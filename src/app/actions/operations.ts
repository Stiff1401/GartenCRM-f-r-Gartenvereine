"use server";

import { and, desc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { billingRunLines, billingRuns, defects, facilities, inspections, members, meterReadings, meters, plots, workDutyPolicies, workEvents, workExemptions, workLogs, leaseParties, leases } from "@/db/schema";
import { canAccessPermission, getCurrentAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import type { ActionState } from "./auth";

const meterSchema=z.object({facilityId:z.string().uuid(),plotId:z.string().uuid().optional().or(z.literal("")),replacedMeterId:z.string().uuid().optional().or(z.literal("")),meterNumber:z.string().trim().min(1),type:z.enum(["water","electricity","wastewater","other"]),scope:z.enum(["facility_main","common","plot"]),unit:z.string().trim().min(1),multiplier:z.coerce.number().positive().default(1),installedAt:z.string().min(4),calibrationDueAt:z.string().optional(),initialValue:z.coerce.number().min(0).default(0)});
export async function createMeterAction(_prev:ActionState,fd:FormData):Promise<ActionState>{const a=await getCurrentAuth();if(!a?.activeTenant||!canAccessPermission(a,"meters:write"))return{error:"Keine Berechtigung zum Verwalten von Zählern."};const p=meterSchema.safeParse(Object.fromEntries(fd));if(!p.success)return{error:p.error.issues[0]?.message??"Ungültige Zählerdaten."};const d=p.data;const tid=a.activeTenant.id;const[f]=await db.select({id:facilities.id}).from(facilities).where(and(eq(facilities.id,d.facilityId),eq(facilities.tenantId,tid))).limit(1);if(!f)return{error:"Anlage gehört nicht zu diesem Verein."};if(d.scope==="plot"&&!d.plotId)return{error:"Parzellenzähler benötigen eine Parzelle."};if(d.plotId){const[pl]=await db.select({id:plots.id,facilityId:plots.facilityId}).from(plots).where(and(eq(plots.id,d.plotId),eq(plots.tenantId,tid))).limit(1);if(!pl||pl.facilityId!==d.facilityId)return{error:"Parzelle gehört nicht zu dieser Anlage."};}const[dup]=await db.select({id:meters.id}).from(meters).where(and(eq(meters.tenantId,tid),eq(meters.meterNumber,d.meterNumber))).limit(1);if(dup)return{error:"Diese Zählernummer existiert bereits."};const[m]=await db.insert(meters).values({tenantId:tid,facilityId:d.facilityId,plotId:d.plotId||null,meterNumber:d.meterNumber,type:d.type,scope:d.scope,unit:d.unit,multiplier:d.multiplier.toFixed(4),installedAt:d.installedAt,calibrationDueAt:d.calibrationDueAt||null}).returning();await db.insert(meterReadings).values({tenantId:tid,meterId:m.id,readingDate:d.installedAt,value:d.initialValue.toFixed(4),readingType:"replacement_in",recordedByUserId:a.user.id,note:"Anfangsstand bei Einbau"});await recordAuditLog({tenantId:tid,actorUserId:a.user.id,actorEmail:a.user.email,action:"create",entityType:"meter",entityId:m.id,summary:`Zähler ${m.meterNumber} angelegt.`});revalidatePath("/app/meters");return{success:`Zähler ${m.meterNumber} gespeichert.`};}
export async function createMeterFormAction(fd:FormData):Promise<void>{await createMeterAction({},fd);}

const readingSchema=z.object({meterId:z.string().uuid(),readingDate:z.string().min(4),value:z.coerce.number().min(0),readingType:z.enum(["annual","interim","replacement_out","replacement_in","estimated"]),note:z.string().optional()});
export async function createMeterReadingAction(_prev:ActionState,fd:FormData):Promise<ActionState>{const a=await getCurrentAuth();if(!a?.activeTenant||!canAccessPermission(a,"meters:write"))return{error:"Keine Berechtigung zum Erfassen von Zählerständen."};const p=readingSchema.safeParse(Object.fromEntries(fd));if(!p.success)return{error:p.error.issues[0]?.message??"Ungültiger Zählerstand."};const d=p.data;const tid=a.activeTenant.id;const[m]=await db.select().from(meters).where(and(eq(meters.id,d.meterId),eq(meters.tenantId,tid))).limit(1);if(!m)return{error:"Zähler gehört nicht zu diesem Verein."};const[previous]=await db.select().from(meterReadings).where(and(eq(meterReadings.tenantId,tid),eq(meterReadings.meterId,m.id))).orderBy(desc(meterReadings.readingDate),desc(meterReadings.createdAt)).limit(1);if(previous&&(d.readingDate<previous.readingDate||d.value<Number(previous.value))&&d.readingType!=="replacement_in")return{error:"Datum und Stand dürfen gegenüber der letzten Ablesung nicht zurückgehen. Bei Zählerwechsel den Typ ‚Einbau‘ wählen."};const[r]=await db.insert(meterReadings).values({tenantId:tid,meterId:m.id,readingDate:d.readingDate,value:d.value.toFixed(4),readingType:d.readingType,note:d.note||null,recordedByUserId:a.user.id}).returning();await recordAuditLog({tenantId:tid,actorUserId:a.user.id,actorEmail:a.user.email,action:"create",entityType:"meter_reading",entityId:r.id,summary:`Zählerstand ${m.meterNumber}: ${d.value} ${m.unit}.`});revalidatePath("/app/meters");return{success:"Zählerstand gespeichert."};}
export async function createMeterReadingFormAction(fd:FormData):Promise<void>{await createMeterReadingAction({},fd);}

const eventSchema=z.object({facilityId:z.string().uuid().optional().or(z.literal("")),title:z.string().trim().min(2),description:z.string().optional(),eventDate:z.string().min(4),durationHours:z.coerce.number().positive().max(24),maxHelpers:z.preprocess(v=>v===""||v===undefined?undefined:v,z.coerce.number().int().positive().optional())});
export async function createWorkEventAction(_prev:ActionState,fd:FormData):Promise<ActionState>{const a=await getCurrentAuth();if(!a?.activeTenant||!canAccessPermission(a,"work_duties:write"))return{error:"Keine Berechtigung für Arbeitseinsätze."};const p=eventSchema.safeParse(Object.fromEntries(fd));if(!p.success)return{error:p.error.issues[0]?.message??"Ungültiger Einsatz."};const d=p.data;const tid=a.activeTenant.id;if(d.facilityId){const[f]=await db.select({id:facilities.id}).from(facilities).where(and(eq(facilities.id,d.facilityId),eq(facilities.tenantId,tid))).limit(1);if(!f)return{error:"Anlage gehört nicht zu diesem Verein."};}await db.insert(workEvents).values({tenantId:tid,facilityId:d.facilityId||null,title:d.title,description:d.description||null,eventDate:d.eventDate,durationHours:d.durationHours.toFixed(2),maxHelpers:d.maxHelpers??null,createdByUserId:a.user.id});await recordAuditLog({tenantId:tid,actorUserId:a.user.id,actorEmail:a.user.email,action:"create",entityType:"work_event",summary:`Arbeitseinsatz „${d.title}“ geplant.`});revalidatePath("/app/work");return{success:"Arbeitseinsatz geplant."};}
export async function createWorkEventFormAction(fd:FormData):Promise<void>{await createWorkEventAction({},fd);}

const logSchema=z.object({memberId:z.string().uuid(),eventId:z.string().uuid().optional().or(z.literal("")),workDate:z.string().min(4),hours:z.coerce.number().positive().max(24),description:z.string().optional()});
export async function createWorkLogAction(_prev:ActionState,fd:FormData):Promise<ActionState>{const a=await getCurrentAuth();if(!a?.activeTenant||!canAccessPermission(a,"work_duties:write"))return{error:"Keine Berechtigung zum Erfassen von Stunden."};const p=logSchema.safeParse(Object.fromEntries(fd));if(!p.success)return{error:p.error.issues[0]?.message??"Ungültige Stunden."};const d=p.data;const tid=a.activeTenant.id;const[m]=await db.select({id:members.id}).from(members).where(and(eq(members.id,d.memberId),eq(members.tenantId,tid))).limit(1);if(!m)return{error:"Mitglied gehört nicht zu diesem Verein."};if(d.eventId){const[e]=await db.select({id:workEvents.id}).from(workEvents).where(and(eq(workEvents.id,d.eventId),eq(workEvents.tenantId,tid))).limit(1);if(!e)return{error:"Einsatz gehört nicht zu diesem Verein."};}await db.insert(workLogs).values({tenantId:tid,memberId:d.memberId,eventId:d.eventId||null,workDate:d.workDate,hours:d.hours.toFixed(2),description:d.description||null,confirmedByUserId:a.user.id});revalidatePath("/app/work");return{success:"Arbeitsstunden erfasst."};}
export async function createWorkLogFormAction(fd:FormData):Promise<void>{await createWorkLogAction({},fd);}

const policySchema=z.object({basis:z.enum(["per_plot","per_member"]),annualHoursPerPlot:z.coerce.number().min(0).max(500),annualHoursPerMember:z.coerce.number().min(0).max(500),compensationEuro:z.coerce.number().min(0).max(1000),exemptionAge:z.coerce.number().int().min(18).max(120),carryoverEnabled:z.boolean(),carryoverLimitHours:z.coerce.number().min(0).max(500)});
export async function saveWorkPolicyAction(_prev:ActionState,fd:FormData):Promise<ActionState>{const a=await getCurrentAuth();if(!a?.activeTenant||!canAccessPermission(a,"work_duties:write"))return{error:"Keine Berechtigung für die Pflichtstunden-Regeln."};const p=policySchema.safeParse({basis:fd.get("basis"),annualHoursPerPlot:fd.get("annualHoursPerPlot"),annualHoursPerMember:fd.get("annualHoursPerMember"),compensationEuro:fd.get("compensationEuro"),exemptionAge:fd.get("exemptionAge"),carryoverEnabled:fd.get("carryoverEnabled")==="on",carryoverLimitHours:fd.get("carryoverLimitHours")||0});if(!p.success)return{error:p.error.issues[0]?.message??"Ungültige Stundenregel."};const d=p.data;await db.insert(workDutyPolicies).values({tenantId:a.activeTenant.id,basis:d.basis,annualHoursPerPlot:d.annualHoursPerPlot.toFixed(2),annualHoursPerMember:d.annualHoursPerMember.toFixed(2),compensationCentsPerHour:Math.round(d.compensationEuro*100),exemptionAge:d.exemptionAge,carryoverEnabled:d.carryoverEnabled,carryoverLimitHours:d.carryoverLimitHours.toFixed(2),updatedAt:new Date()}).onConflictDoUpdate({target:workDutyPolicies.tenantId,set:{basis:d.basis,annualHoursPerPlot:d.annualHoursPerPlot.toFixed(2),annualHoursPerMember:d.annualHoursPerMember.toFixed(2),compensationCentsPerHour:Math.round(d.compensationEuro*100),exemptionAge:d.exemptionAge,carryoverEnabled:d.carryoverEnabled,carryoverLimitHours:d.carryoverLimitHours.toFixed(2),updatedAt:new Date()}});revalidatePath("/app/work");return{success:"Pflichtstunden-Regeln gespeichert."};}
export async function saveWorkPolicyFormAction(fd:FormData):Promise<void>{await saveWorkPolicyAction({},fd);}

const exemptionSchema=z.object({memberId:z.string().uuid(),reason:z.string().trim().min(2),reductionPercent:z.coerce.number().int().min(0).max(100),validFrom:z.string().min(4),validTo:z.string().optional(),notes:z.string().optional()});
export async function createWorkExemptionAction(_prev:ActionState,fd:FormData):Promise<ActionState>{const a=await getCurrentAuth();if(!a?.activeTenant||!canAccessPermission(a,"work_duties:write"))return{error:"Keine Berechtigung für Befreiungen."};const p=exemptionSchema.safeParse(Object.fromEntries(fd));if(!p.success)return{error:p.error.issues[0]?.message??"Ungültige Befreiung."};const d=p.data;const tid=a.activeTenant.id;const[m]=await db.select({id:members.id}).from(members).where(and(eq(members.id,d.memberId),eq(members.tenantId,tid))).limit(1);if(!m)return{error:"Mitglied gehört nicht zu diesem Verein."};await db.insert(workExemptions).values({tenantId:tid,memberId:d.memberId,reason:d.reason,reductionPercent:d.reductionPercent,validFrom:d.validFrom,validTo:d.validTo||null,notes:d.notes||null});revalidatePath("/app/work");return{success:"Befreiung gespeichert."};}
export async function createWorkExemptionFormAction(fd:FormData):Promise<void>{await createWorkExemptionAction({},fd);}

export async function createWorkDutyBillingRunAction(_prev:ActionState,fd:FormData):Promise<ActionState>{
  const auth=await getCurrentAuth();
  if(!auth?.activeTenant||!canAccessPermission(auth,"billing:write"))return{error:"Keine Berechtigung zum Erstellen eines Abrechnungslaufs."};
  const parsed=z.coerce.number().int().min(2000).max(2200).safeParse(fd.get("billingYear"));
  if(!parsed.success)return{error:"Ungültiges Abrechnungsjahr."};
  const year=parsed.data;const tenantId=auth.activeTenant.id;const start=`${year}-01-01`;const end=`${year}-12-31`;
  const[existing]=await db.select({id:billingRuns.id,status:billingRuns.status}).from(billingRuns).where(and(eq(billingRuns.tenantId,tenantId),eq(billingRuns.billingYear,year))).limit(1);
  if(existing)return{error:`Für ${year} existiert bereits ein Abrechnungslauf (${existing.status}).`};
  const[policy]=await db.select().from(workDutyPolicies).where(eq(workDutyPolicies.tenantId,tenantId)).limit(1);
  if(!policy)return{error:"Bitte zuerst die Pflichtstunden-Regel konfigurieren."};
  if(policy.carryoverEnabled)return{error:"Der Übertrag ins Folgejahr ist aktiviert. Bitte erst die Überträge prüfen; die automatische Übernahme berücksichtigt derzeit noch kein Stundenkonto aus Vorjahren."};
  const[people,partyRows,leaseRows,plotRows,logs,exemptions]=await Promise.all([
    db.select().from(members).where(eq(members.tenantId,tenantId)),
    db.select().from(leaseParties).where(eq(leaseParties.tenantId,tenantId)),
    db.select().from(leases).where(eq(leases.tenantId,tenantId)),
    db.select().from(plots).where(eq(plots.tenantId,tenantId)),
    db.select().from(workLogs).where(and(eq(workLogs.tenantId,tenantId),eq(workLogs.status,"approved"))),
    db.select().from(workExemptions).where(eq(workExemptions.tenantId,tenantId)),
  ]);
  const unitCents=policy.compensationCentsPerHour;
  const eligibleLeases=leaseRows.filter(lease=>lease.status==="active"&&plotRows.some(plot=>plot.id===lease.plotId&&plot.status==="leased"));
  const plotChargeRecipients=new Map<string,Set<string>>();
  for(const lease of eligibleLeases){
    const leasePartiesForLease=partyRows.filter(party=>party.leaseId===lease.id);
    const recipient=leasePartiesForLease.find(party=>party.role==="billing_recipient")??leasePartiesForLease.find(party=>party.role==="primary_tenant");
    if(recipient){const assigned=plotChargeRecipients.get(recipient.memberId)??new Set<string>();assigned.add(lease.plotId);plotChargeRecipients.set(recipient.memberId,assigned);}
  }
  const charges=people.flatMap(member=>{
    const memberLeaseParties=partyRows.filter(party=>party.memberId===member.id&&eligibleLeases.some(lease=>lease.id===party.leaseId));
    if(!memberLeaseParties.length||member.memberType==="passive"||member.memberType==="honorary"||member.memberType==="former")return[];
    const plotsHeld=policy.basis==="per_plot"?plotChargeRecipients.get(member.id)??new Set<string>():new Set(memberLeaseParties.map(party=>eligibleLeases.find(lease=>lease.id===party.leaseId)!.plotId));
    const required=Number(policy.basis==="per_plot"?policy.annualHoursPerPlot:policy.annualHoursPerMember)*(policy.basis==="per_plot"?plotsHeld.size:1);
    const hours=logs.filter(l=>l.memberId===member.id&&l.workDate>=start&&l.workDate<=end).reduce((sum,l)=>sum+Number(l.hours),0);
    const applicableExemptions=exemptions.filter(x=>x.memberId===member.id&&x.validFrom<=end&&(!x.validTo||x.validTo>=start));
    const birthYear=member.birthDate?Number(member.birthDate.slice(0,4)):null;
    const ageAtYearEnd=birthYear?year-birthYear-(member.birthDate!.slice(5)>"12-31"?1:0):null;
    const exemptByAge=ageAtYearEnd!==null&&ageAtYearEnd>=policy.exemptionAge;
    const reduction=exemptByAge?100:Math.min(100,applicableExemptions.reduce((sum,x)=>sum+x.reductionPercent,0));
    const dueHours=Math.max(0,required*(1-reduction/100)-hours);
    const amountCents=Math.round(dueHours*unitCents);
    if(amountCents<=0)return[];
    return[{memberId:member.id,dueHours:dueHours.toFixed(2),amountCents}];
  });
  if(!charges.length)return{error:`Für ${year} gibt es keine offenen Ersatzgeldbeträge.`};
  try{
    const run=await db.transaction(async tx=>{
      const[created]=await tx.insert(billingRuns).values({tenantId,billingYear:year,status:"draft",createdByUserId:auth.user.id}).returning();
      await tx.insert(billingRunLines).values(charges.map(charge=>({tenantId,billingRunId:created.id,memberId:charge.memberId,lineType:"work_duty" as const,billingYear:year,description:`Ersatzgeld für nicht geleistete Pflichtstunden ${year}`,unpaidHours:charge.dueHours,unitAmountCents:unitCents,amountCents:charge.amountCents})));
      return created;
    });
    await recordAuditLog({tenantId,actorUserId:auth.user.id,actorEmail:auth.user.email,action:"create",entityType:"billing_run",entityId:run.id,summary:`Abrechnungslauf ${year}: ${charges.length} Ersatzgeldpositionen als Entwurf übernommen.`});
  }catch(error){
    if(error instanceof Error&&error.message.toLowerCase().includes("unique"))return{error:`Für ${year} wurde parallel bereits ein Abrechnungslauf angelegt.`};
    throw error;
  }
  revalidatePath("/app/work");
  return{success:`${charges.length} Ersatzgeldpositionen wurden in den Abrechnungslauf ${year} übernommen.`};
}
export async function createWorkDutyBillingRunFormAction(fd:FormData):Promise<void>{await createWorkDutyBillingRunAction({},fd);}

const inspectionSchema=z.object({facilityId:z.string().uuid(),inspectionDate:z.string().min(4),reason:z.enum(["regular","tenant_change","complaint","other"]),summary:z.string().optional()});
export async function createInspectionAction(_prev:ActionState,fd:FormData):Promise<ActionState>{const a=await getCurrentAuth();if(!a?.activeTenant||!canAccessPermission(a,"inspections:write"))return{error:"Keine Berechtigung für Begehungen."};const p=inspectionSchema.safeParse(Object.fromEntries(fd));if(!p.success)return{error:p.error.issues[0]?.message??"Ungültige Begehung."};const d=p.data;const tid=a.activeTenant.id;const[f]=await db.select({id:facilities.id}).from(facilities).where(and(eq(facilities.id,d.facilityId),eq(facilities.tenantId,tid))).limit(1);if(!f)return{error:"Anlage gehört nicht zu diesem Verein."};const[i]=await db.insert(inspections).values({tenantId:tid,facilityId:d.facilityId,inspectionDate:d.inspectionDate,reason:d.reason,summary:d.summary||null,inspectorUserId:a.user.id}).returning();await recordAuditLog({tenantId:tid,actorUserId:a.user.id,actorEmail:a.user.email,action:"create",entityType:"inspection",entityId:i.id,summary:`Begehung am ${d.inspectionDate} angelegt.`});revalidatePath("/app/inspections");return{success:"Begehung angelegt."};}
export async function createInspectionFormAction(fd:FormData):Promise<void>{await createInspectionAction({},fd);}

const defectSchema=z.object({inspectionId:z.string().uuid(),plotId:z.string().uuid(),category:z.string().trim().min(2),severity:z.coerce.number().int().min(1).max(3),description:z.string().trim().min(3),dueDate:z.string().optional()});
export async function createDefectAction(_prev:ActionState,fd:FormData):Promise<ActionState>{const a=await getCurrentAuth();if(!a?.activeTenant||!canAccessPermission(a,"inspections:write"))return{error:"Keine Berechtigung für Mängel."};const p=defectSchema.safeParse(Object.fromEntries(fd));if(!p.success)return{error:p.error.issues[0]?.message??"Ungültiger Mangel."};const d=p.data;const tid=a.activeTenant.id;const[i]=await db.select({id:inspections.id,facilityId:inspections.facilityId}).from(inspections).where(and(eq(inspections.id,d.inspectionId),eq(inspections.tenantId,tid))).limit(1);const[pl]=await db.select({id:plots.id,facilityId:plots.facilityId}).from(plots).where(and(eq(plots.id,d.plotId),eq(plots.tenantId,tid))).limit(1);if(!i||!pl||pl.facilityId!==i.facilityId)return{error:"Begehung und Parzelle müssen zur selben Vereinsanlage gehören."};const[x]=await db.insert(defects).values({tenantId:tid,inspectionId:d.inspectionId,plotId:d.plotId,category:d.category,severity:d.severity,description:d.description,dueDate:d.dueDate||null}).returning();await recordAuditLog({tenantId:tid,actorUserId:a.user.id,actorEmail:a.user.email,action:"create",entityType:"defect",entityId:x.id,summary:`Mangel auf Parzelle erfasst: ${d.category}.`});revalidatePath("/app/inspections");return{success:"Mangel protokolliert."};}
export async function createDefectFormAction(fd:FormData):Promise<void>{await createDefectAction({},fd);}

export async function resolveDefectAction(fd:FormData):Promise<void>{const a=await getCurrentAuth();if(!a?.activeTenant||!canAccessPermission(a,"inspections:write"))return;const id=String(fd.get("defectId")||"");if(!z.string().uuid().safeParse(id).success)return;await db.update(defects).set({status:"resolved",updatedAt:new Date()}).where(and(eq(defects.id,id),eq(defects.tenantId,a.activeTenant.id)));revalidatePath("/app/inspections");}
