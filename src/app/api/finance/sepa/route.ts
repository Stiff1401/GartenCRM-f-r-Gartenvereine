import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { creditNotes, invoices, members, paymentAllocations, returnDebitCases, sepaExportLines, sepaExports, sepaMandates, tenantSettings } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { decryptSecret } from "@/lib/crypto";
import { recordAuditLog } from "@/lib/audit";

const xml=(value:string)=>value.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&apos;");
const money=(cents:number)=>(cents/100).toFixed(2);

export async function GET(request:Request){
  const auth=await getCurrentAuth();if(!auth?.activeTenant||!canAccessPermission(auth,"finance.sepa:manage"))return new Response("Nicht berechtigt",{status:403});
  const id=new URL(request.url).searchParams.get("id");if(!id)return new Response("Export-ID fehlt",{status:400});
  const[exportRow]=await db.select().from(sepaExports).where(and(eq(sepaExports.id,id),eq(sepaExports.tenantId,auth.activeTenant.id))).limit(1);
  if(!exportRow)return new Response("SEPA-Export nicht gefunden",{status:404});
  return new Response(exportRow.xmlContent,{headers:{"Content-Type":"application/xml; charset=utf-8","Content-Disposition":`attachment; filename="${exportRow.messageId}.xml"`,"Cache-Control":"private, no-store"}});
}

export async function POST(request:Request){
  const auth=await getCurrentAuth();if(!auth?.activeTenant||!canAccessPermission(auth,"finance.sepa:manage"))return Response.json({error:"Keine Berechtigung für SEPA-Exporte."},{status:403});
  let payload:{invoiceIds?:unknown;dueDate?:unknown};try{payload=await request.json();}catch{return Response.json({error:"Ungültige Anfrage."},{status:400});}
  if(!Array.isArray(payload.invoiceIds)||payload.invoiceIds.length<1||payload.invoiceIds.length>500||payload.invoiceIds.some(id=>typeof id!=="string")||typeof payload.dueDate!=="string"||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(payload.dueDate))return Response.json({error:"Bitte Rechnungen und Einzugsdatum angeben."},{status:400});
  const invoiceIds=payload.invoiceIds as string[];if(new Set(invoiceIds).size!==invoiceIds.length)return Response.json({error:"Eine Rechnung wurde mehrfach ausgewählt."},{status:400});
  const tenantId=auth.activeTenant.id;const[settings]=await db.select().from(tenantSettings).where(eq(tenantSettings.tenantId,tenantId)).limit(1);
  if(!settings?.creditorId||!settings.iban||!settings.legalName)return Response.json({error:"Vereinsname, IBAN und SEPA-Gläubiger-ID müssen in den Vereinseinstellungen hinterlegt sein."},{status:400});
  const creditorIban=settings.iban;const creditorId=settings.creditorId;const creditorName=settings.legalName;
  const selected=await db.select().from(invoices).where(and(eq(invoices.tenantId,tenantId),inArray(invoices.id,invoiceIds)));
  const [creditRows, paymentRows, returnFeeRows]=await Promise.all([
    db.select().from(creditNotes).where(and(eq(creditNotes.tenantId,tenantId),inArray(creditNotes.invoiceId,invoiceIds))),
    db.select().from(paymentAllocations).where(and(eq(paymentAllocations.tenantId,tenantId),inArray(paymentAllocations.invoiceId,invoiceIds))),
    db.select().from(returnDebitCases).where(and(eq(returnDebitCases.tenantId,tenantId),inArray(returnDebitCases.invoiceId,invoiceIds))),
  ]);
  const dueCents=(invoiceId:string,total:number)=>total+returnFeeRows.filter(row=>row.invoiceId===invoiceId).reduce((sum,row)=>sum+row.feeCents,0)-creditRows.filter(row=>row.invoiceId===invoiceId).reduce((sum,row)=>sum+row.amountCents,0)-paymentRows.filter(row=>row.invoiceId===invoiceId).reduce((sum,row)=>sum+row.amountCents,0);
  if(selected.length!==invoiceIds.length||selected.some(invoice=>(invoice.status!=="issued"&&invoice.status!=="partially_paid")||!invoice.dueDate||invoice.dueDate!==payload.dueDate||invoice.sepaExportedAt||dueCents(invoice.id,invoice.totalAmountCents)<=0))return Response.json({error:"Alle ausgewählten Rechnungen müssen einen offenen Restbetrag haben, am gewählten Datum fällig und noch nicht exportiert sein."},{status:409});
  const mandates=await db.select().from(sepaMandates).where(and(eq(sepaMandates.tenantId,tenantId),eq(sepaMandates.status,"active"),inArray(sepaMandates.memberId,selected.map(invoice=>invoice.memberId))));
  const missing=selected.filter(invoice=>!mandates.some(mandate=>mandate.memberId===invoice.memberId));if(missing.length)return Response.json({error:`Für ${missing.length} Rechnungsempfänger fehlt ein aktives SEPA-Mandat.`},{status:409});
  const people=await db.select().from(members).where(eq(members.tenantId,tenantId));
  const joined=selected.map(invoice=>({invoice,amountCents:dueCents(invoice.id,invoice.totalAmountCents),mandate:mandates.find(row=>row.memberId===invoice.memberId)!,member:people.find(row=>row.id===invoice.memberId)}));
  if(joined.some(row=>!row.member))return Response.json({error:"Mindestens ein Rechnungsempfänger wurde nicht gefunden."},{status:409});
  if(joined.some(row=>row.amountCents<=0))return Response.json({error:"SEPA-Beträge müssen positiv sein."},{status:400});
  const msgId=randomUUID().replaceAll("-","");const createdAt=new Date().toISOString();const controlSum=joined.reduce((sum,row)=>sum+row.amountCents,0);
  const instructions=["FRST","RCUR","OOFF","FNAL"].map(sequenceType=>joined.filter(row=>row.mandate.sequenceType===sequenceType)).filter(rows=>rows.length>0).map((rows,index)=>{
    const sequenceType=rows[0].mandate.sequenceType;
    const txs=rows.map(({invoice,amountCents,mandate,member})=>`<DrctDbtTxInf><PmtId><EndToEndId>${xml(invoice.invoiceNumber)}</EndToEndId></PmtId><InstdAmt Ccy="EUR">${money(amountCents)}</InstdAmt><DrctDbtTx><MndtRltdInf><MndtId>${xml(mandate.mandateReference)}</MndtId><DtOfSgntr>${xml(mandate.signedAt)}</DtOfSgntr></MndtRltdInf></DrctDbtTx><DbtrAgt><FinInstnId>${mandate.debtorBic?`<BICFI>${xml(mandate.debtorBic)}</BICFI>`:"<Othr><Id>NOTPROVIDED</Id></Othr>"}</FinInstnId></DbtrAgt><Dbtr><Nm>${xml(`${member!.firstName} ${member!.lastName}`)}</Nm></Dbtr><DbtrAcct><Id><IBAN>${xml(decryptSecret(mandate.debtorIbanEncrypted))}</IBAN></Id></DbtrAcct><RmtInf><Ustrd>${xml(`Rechnung ${invoice.invoiceNumber}`)}</Ustrd></RmtInf></DrctDbtTxInf>`).join("");
    const total=rows.reduce((sum,row)=>sum+row.amountCents,0);
    return `<PmtInf><PmtInfId>${msgId}-${index+1}</PmtInfId><PmtMtd>DD</PmtMtd><NbOfTxs>${rows.length}</NbOfTxs><CtrlSum>${money(total)}</CtrlSum><PmtTpInf><SvcLvl><Cd>SEPA</Cd></SvcLvl><LclInstrm><Cd>CORE</Cd></LclInstrm><SeqTp>${sequenceType}</SeqTp></PmtTpInf><ReqdColltnDt>${xml(payload.dueDate as string)}</ReqdColltnDt><Cdtr><Nm>${xml(creditorName)}</Nm></Cdtr><CdtrAcct><Id><IBAN>${xml(creditorIban.replaceAll(" ",""))}</IBAN></Id></CdtrAcct><CdtrAgt><FinInstnId>${settings.bic?`<BICFI>${xml(settings.bic)}</BICFI>`:"<Othr><Id>NOTPROVIDED</Id></Othr>"}</FinInstnId></CdtrAgt><ChrgBr>SLEV</ChrgBr><CdtrSchmeId><Id><PrvtId><Othr><Id>${xml(creditorId)}</Id><SchmeNm><Prtry>SEPA</Prtry></SchmeNm></Othr></PrvtId></Id></CdtrSchmeId>${txs}</PmtInf>`;
  }).join("");
  const document=`<?xml version="1.0" encoding="UTF-8"?><Document xmlns="urn:iso:std:iso:20022:tech:xsd:pain.008.001.08"><CstmrDrctDbtInitn><GrpHdr><MsgId>${msgId}</MsgId><CreDtTm>${createdAt}</CreDtTm><NbOfTxs>${selected.length}</NbOfTxs><CtrlSum>${money(controlSum)}</CtrlSum><InitgPty><Nm>${xml(creditorName)}</Nm></InitgPty></GrpHdr>${instructions}</CstmrDrctDbtInitn></Document>`;
  try{
    const exportRow=await db.transaction(async tx=>{
      const[row]=await tx.insert(sepaExports).values({tenantId,messageId:msgId,dueDate:payload.dueDate as string,xmlContent:document,createdByUserId:auth.user.id}).returning();
      await tx.insert(sepaExportLines).values(selected.map(invoice=>({tenantId,exportId:row.id,invoiceId:invoice.id})));
      await tx.update(invoices).set({sepaExportedAt:new Date()}).where(and(eq(invoices.tenantId,tenantId),inArray(invoices.id,invoiceIds)));
      return row;
    });
    await recordAuditLog({tenantId,actorUserId:auth.user.id,actorEmail:auth.user.email,action:"export",entityType:"sepa_export",entityId:exportRow.id,summary:`SEPA-Lastschriftdatei ${msgId} mit ${selected.length} Rechnungen erzeugt.`});
    return Response.json({id:exportRow.id,messageId:msgId,count:selected.length,totalCents:controlSum});
  }catch(error){if(error instanceof Error&&error.message.toLowerCase().includes("unique"))return Response.json({error:"Mindestens eine Rechnung wurde bereits exportiert."},{status:409});throw error;}
}
