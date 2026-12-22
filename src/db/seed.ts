import { eq } from "drizzle-orm";
import { db, pool } from "./index";
import {
  auditLogs,
  facilities,
  leaseParties,
  leases,
  members,
  platformBillingRecords,
  plots,
  pricingZones,
  securityDeposits,
  tenantMemberships,
  tenantSettings,
  tenants,
  users,
  waitlistEntries,
} from "./schema";
import { hashPassword } from "../lib/crypto";
import { ensureS3Bucket } from "../lib/infra";

async function upsertUser(params: {
  email: string;
  fullName: string;
  password: string;
  isSuperAdmin?: boolean;
}) {
  const existing = await db
    .select()
    .from(users)
    .where(eq(users.email, params.email))
    .limit(1);
  if (existing[0]) return existing[0];

  const [created] = await db
    .insert(users)
    .values({
      email: params.email,
      fullName: params.fullName,
      passwordHash: hashPassword(params.password),
      isSuperAdmin: params.isSuperAdmin ?? false,
      isActive: true,
    })
    .returning();
  return created;
}

async function main() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_SEED !== "true") {
    console.error("Seed mit Demo-Daten im Produktivbetrieb abgebrochen. Für den ersten Admin: npm run admin:create");
    process.exit(1);
  }
  console.log("Starte Seed für Garten-CRM (Phase 1)...");

  const superAdmin = await upsertUser({
    email: "admin@garten-crm.local",
    fullName: "Plattform Betreiber",
    password: "Admin1234!",
    isSuperAdmin: true,
  });

  const boardUser = await upsertUser({
    email: "vorstand@sonnenblick.de",
    fullName: "Sabine Weber (1. Vorsitzende)",
    password: "Demo1234!",
  });

  const treasurerUser = await upsertUser({
    email: "kasse@sonnenblick.de",
    fullName: "Thomas Becker (Kassenwart)",
    password: "Demo1234!",
  });

  const utilityUser = await upsertUser({
    email: "wasserwart@sonnenblick.de",
    fullName: "Klaus Richter (Wasserwart)",
    password: "Demo1234!",
  });

  const advisorUser = await upsertUser({
    email: "fachberater@sonnenblick.de",
    fullName: "Monika Hartmann (Fachberaterin)",
    password: "Demo1234!",
  });

  // Mandant 1: Aktiver Verein
  let [sonnenblick] = await db
    .select()
    .from(tenants)
    .where(eq(tenants.slug, "kgv-sonnenblick"))
    .limit(1);

  if (!sonnenblick) {
    [sonnenblick] = await db
      .insert(tenants)
      .values({
        slug: "kgv-sonnenblick",
        name: "Kleingartenverein Sonnenblick e.V.",
        shortName: "KGV Sonnenblick",
        status: "active",
        planTier: "medium",
        maxPlots: 150,
        monthlyPriceCents: 4900,
        activatedAt: new Date(),
        activatedByUserId: superAdmin.id,
        billingEmail: "kasse@sonnenblick.de",
        billingNotes: "Jahresabrechnung per Überweisung freigeschaltet.",
      })
      .returning();

    await db.insert(tenantSettings).values({
      tenantId: sonnenblick.id,
      legalName: "Kleingartenverein Sonnenblick e.V.",
      registryCourt: "Amtsgericht Charlottenburg",
      registryNumber: "VR 12345 B",
      taxNumber: "27/670/54321",
      exemptionNoticeDate: "2025-04-12",
      exemptionNoticeAuthority: "Finanzamt für Körperschaften I Berlin",
      creditorId: "DE98ZZZ09999999999",
      bankName: "Berliner Volksbank eG",
      iban: "DE89370400440532013000",
      bic: "COBADEFFXXX",
      skrStandard: "SKR42",
      street: "Am Sonnenhang 12",
      postalCode: "12345",
      city: "Berlin",
      contactEmail: "vorstand@sonnenblick.de",
      phone: "030 1234567",
      website: "https://kgv-sonnenblick.example",
      letterheadFooter:
        "Kleingartenverein Sonnenblick e.V. • Gemeinnützig anerkannt • VR 12345 B",
    });

    await db.insert(tenantMemberships).values([
      {
        tenantId: sonnenblick.id,
        userId: boardUser.id,
        roleKey: "board_admin",
        status: "active",
      },
      {
        tenantId: sonnenblick.id,
        userId: treasurerUser.id,
        roleKey: "treasurer",
        status: "active",
      },
      {
        tenantId: sonnenblick.id,
        userId: utilityUser.id,
        roleKey: "utility_warden",
        status: "active",
      },
      {
        tenantId: sonnenblick.id,
        userId: advisorUser.id,
        roleKey: "garden_advisor",
        status: "active",
      },
    ]);

    await db.insert(platformBillingRecords).values({
      tenantId: sonnenblick.id,
      invoiceNumber: "SAAS-2026-0001",
      periodStart: "2026-01-01",
      periodEnd: "2026-12-31",
      amountCents: 58800,
      status: "paid",
      notes: "Tarif Medium (bis 150 Parzellen) – Jahresrechnung",
      issuedAt: new Date("2026-01-05T10:00:00Z"),
      paidAt: new Date("2026-01-12T10:00:00Z"),
    });

    await db.insert(auditLogs).values({
      tenantId: sonnenblick.id,
      actorUserId: superAdmin.id,
      actorEmail: superAdmin.email,
      action: "status_change",
      entityType: "tenant",
      entityId: sonnenblick.id,
      summary: "Verein KGV Sonnenblick e.V. im Tarif Medium aktiviert.",
    });
  }

  // Mandant 2: Trial-Verein (Self-Service Testphase)
  let [waldfrieden] = await db
    .select()
    .from(tenants)
    .where(eq(tenants.slug, "kgv-waldfrieden"))
    .limit(1);

  if (!waldfrieden) {
    const waldOwner = await upsertUser({
      email: "leitung@waldfrieden.de",
      fullName: "Jürgen Sommer (Vorsitzender)",
      password: "Demo1234!",
    });

    const trialEnd = new Date();
    trialEnd.setDate(trialEnd.getDate() + 21);

    [waldfrieden] = await db
      .insert(tenants)
      .values({
        slug: "kgv-waldfrieden",
        name: "Gartenfreunde Waldfrieden e.V.",
        shortName: "Waldfrieden",
        status: "trial",
        planTier: "trial",
        maxPlots: 50,
        monthlyPriceCents: 0,
        trialEndsAt: trialEnd,
        billingEmail: "leitung@waldfrieden.de",
        billingNotes: "Self-Service Testphase gestartet; Freischaltung angefragt.",
      })
      .returning();

    await db.insert(tenantSettings).values({
      tenantId: waldfrieden.id,
      legalName: "Gartenfreunde Waldfrieden e.V.",
      skrStandard: "SKR49",
      city: "Potsdam",
      contactEmail: "leitung@waldfrieden.de",
    });

    await db.insert(tenantMemberships).values({
      tenantId: waldfrieden.id,
      userId: waldOwner.id,
      roleKey: "board_admin",
      status: "active",
    });

    await db.insert(auditLogs).values({
      tenantId: waldfrieden.id,
      actorUserId: waldOwner.id,
      actorEmail: waldOwner.email,
      action: "create",
      entityType: "tenant",
      entityId: waldfrieden.id,
      summary: "Self-Service-Testphase für Gartenfreunde Waldfrieden e.V. erstellt.",
    });
  }

  // Phase 2 Demo-Daten für KGV Sonnenblick (idempotent)
  const existingFacilities = await db
    .select({ id: facilities.id })
    .from(facilities)
    .where(eq(facilities.tenantId, sonnenblick.id))
    .limit(1);

  if (existingFacilities.length === 0) {
    const [nord, sued] = await db
      .insert(facilities)
      .values([
        {
          tenantId: sonnenblick.id,
          name: "Anlage Nord – Hauptgelände",
          address: "Am Sonnenhang 12, 12345 Berlin",
          description:
            "Hauptanlage mit Vereinsheim, zentraler Wasserversorgung und 240V-Stromnetz.",
        },
        {
          tenantId: sonnenblick.id,
          name: "Anlage Süd – Am Bach",
          address: "Erlenweg 4, 12345 Berlin",
          description: "Ruhige Außenanlage mit Saisonwasser und großzügigen Parzellen.",
        },
      ])
      .returning();

    const [zoneStandard, zoneHang, zoneSued] = await db
      .insert(pricingZones)
      .values([
        {
          tenantId: sonnenblick.id,
          facilityId: nord.id,
          name: "Standard-Kleingarten (Nord)",
          rentPerSqmEur: "0.3500",
          validFrom: "2024-01-01",
          notes: "Reguläre Unterpacht gemäß BKleingG-Höchstpacht.",
        },
        {
          tenantId: sonnenblick.id,
          facilityId: nord.id,
          name: "Sonnenhang (erhöhte Lage)",
          rentPerSqmEur: "0.4200",
          validFrom: "2024-01-01",
          notes: "Inkl. Hangbefestigung / Wegeanteil.",
        },
        {
          tenantId: sonnenblick.id,
          facilityId: sued.id,
          name: "Bachwiese (Süd)",
          rentPerSqmEur: "0.3200",
          validFrom: "2024-01-01",
        },
      ])
      .returning();

    const seededPlots = await db
      .insert(plots)
      .values([
        {
          tenantId: sonnenblick.id,
          facilityId: nord.id,
          pricingZoneId: zoneStandard.id,
          plotNumber: "N-01",
          areaSqm: "340.00",
          extraAreaSqm: "12.00",
          status: "leased",
          hasElectricity: true,
          hasSeasonalWater: true,
          hasYearRoundWater: false,
          hasSepticTank: true,
          cabinAreaSqm: "24.00",
          cabinBuildYear: 1988,
          cabinProtected: true,
          mapGeometry: { x: 6, y: 12, w: 18, h: 24 },
          notes: "Bestandsschutz Laube >24m² nicht nötig, exakt 24m².",
        },
        {
          tenantId: sonnenblick.id,
          facilityId: nord.id,
          pricingZoneId: zoneStandard.id,
          plotNumber: "N-02",
          areaSqm: "385.00",
          extraAreaSqm: "0.00",
          status: "leased",
          hasElectricity: true,
          hasSeasonalWater: true,
          cabinAreaSqm: "22.50",
          cabinBuildYear: 1998,
          cabinProtected: false,
          mapGeometry: { x: 27, y: 12, w: 18, h: 24 },
        },
        {
          tenantId: sonnenblick.id,
          facilityId: nord.id,
          pricingZoneId: zoneHang.id,
          plotNumber: "N-03",
          areaSqm: "410.00",
          extraAreaSqm: "15.00",
          status: "terminated",
          hasElectricity: true,
          hasSeasonalWater: true,
          hasSepticTank: true,
          cabinAreaSqm: "28.00",
          cabinBuildYear: 1979,
          cabinProtected: true,
          mapGeometry: { x: 48, y: 12, w: 18, h: 24 },
          notes: "Kündigung zum 30.11. eingegangen; Schätzung steht an.",
        },
        {
          tenantId: sonnenblick.id,
          facilityId: nord.id,
          pricingZoneId: zoneHang.id,
          plotNumber: "N-04",
          areaSqm: "310.00",
          extraAreaSqm: "0.00",
          status: "vacant",
          hasElectricity: true,
          hasSeasonalWater: true,
          cabinAreaSqm: "18.00",
          cabinBuildYear: 2005,
          cabinProtected: false,
          mapGeometry: { x: 69, y: 12, w: 18, h: 24 },
          notes: "Sofort neu zu verpachten über Warteliste.",
        },
        {
          tenantId: sonnenblick.id,
          facilityId: nord.id,
          pricingZoneId: zoneStandard.id,
          plotNumber: "N-05",
          areaSqm: "360.00",
          extraAreaSqm: "0.00",
          status: "in_valuation",
          hasElectricity: true,
          hasSeasonalWater: true,
          cabinAreaSqm: "24.00",
          cabinBuildYear: 1991,
          cabinProtected: false,
          mapGeometry: { x: 6, y: 52, w: 24, h: 26 },
        },
        {
          tenantId: sonnenblick.id,
          facilityId: nord.id,
          pricingZoneId: zoneStandard.id,
          plotNumber: "N-06",
          areaSqm: "400.00",
          extraAreaSqm: "10.00",
          status: "leased",
          hasElectricity: true,
          hasSeasonalWater: true,
          hasYearRoundWater: true,
          cabinAreaSqm: "24.00",
          cabinBuildYear: 2012,
          cabinProtected: false,
          mapGeometry: { x: 34, y: 52, w: 24, h: 26 },
        },
        {
          tenantId: sonnenblick.id,
          facilityId: sued.id,
          pricingZoneId: zoneSued.id,
          plotNumber: "S-01",
          areaSqm: "450.00",
          extraAreaSqm: "0.00",
          status: "leased",
          hasElectricity: true,
          hasSeasonalWater: true,
          cabinAreaSqm: "20.00",
          cabinBuildYear: 1994,
          cabinProtected: false,
          mapGeometry: { x: 8, y: 16, w: 26, h: 30 },
        },
        {
          tenantId: sonnenblick.id,
          facilityId: sued.id,
          pricingZoneId: zoneSued.id,
          plotNumber: "S-02",
          areaSqm: "420.00",
          extraAreaSqm: "0.00",
          status: "leased",
          hasElectricity: false,
          hasSeasonalWater: true,
          cabinAreaSqm: "16.00",
          cabinBuildYear: 1984,
          cabinProtected: true,
          mapGeometry: { x: 38, y: 16, w: 26, h: 30 },
        },
        {
          tenantId: sonnenblick.id,
          facilityId: sued.id,
          pricingZoneId: zoneSued.id,
          plotNumber: "S-03",
          areaSqm: "390.00",
          extraAreaSqm: "0.00",
          status: "vacant",
          hasElectricity: true,
          hasSeasonalWater: true,
          cabinAreaSqm: "24.00",
          cabinBuildYear: 2001,
          cabinProtected: false,
          mapGeometry: { x: 68, y: 16, w: 24, h: 30 },
        },
        {
          tenantId: sonnenblick.id,
          facilityId: sued.id,
          pricingZoneId: zoneSued.id,
          plotNumber: "S-04",
          areaSqm: "375.00",
          extraAreaSqm: "0.00",
          status: "inactive",
          hasElectricity: false,
          hasSeasonalWater: false,
          mapGeometry: { x: 8, y: 56, w: 26, h: 28 },
          notes: "Vorübergehend Biotop-/Ausgleichsfläche.",
        },
      ])
      .returning();

    const plotByNum = Object.fromEntries(seededPlots.map((p) => [p.plotNumber, p]));

    const seededMembers = await db
      .insert(members)
      .values([
        {
          tenantId: sonnenblick.id,
          memberNumber: "M-001",
          memberType: "active_tenant",
          salutation: "Frau",
          firstName: "Sabine",
          lastName: "Weber",
          street: "Lindenallee 14",
          postalCode: "12345",
          city: "Berlin",
          email: "vorstand@sonnenblick.de",
          phone: "0171 1112233",
          birthDate: "1968-05-14",
          joinedAt: "2014-03-01",
          preferredDispatch: "email",
        },
        {
          tenantId: sonnenblick.id,
          memberNumber: "M-002",
          memberType: "co_tenant",
          salutation: "Herr",
          firstName: "Frank",
          lastName: "Weber",
          street: "Lindenallee 14",
          postalCode: "12345",
          city: "Berlin",
          email: "f.weber@example.de",
          phone: "0171 1112234",
          birthDate: "1966-11-02",
          joinedAt: "2014-03-01",
          preferredDispatch: "email",
        },
        {
          tenantId: sonnenblick.id,
          memberNumber: "M-003",
          memberType: "active_tenant",
          salutation: "Herr",
          firstName: "Thomas",
          lastName: "Becker",
          street: "Bergstraße 8",
          postalCode: "12345",
          city: "Berlin",
          email: "kasse@sonnenblick.de",
          phone: "0172 3344556",
          birthDate: "1974-09-20",
          joinedAt: "2017-04-15",
          preferredDispatch: "email",
        },
        {
          tenantId: sonnenblick.id,
          memberNumber: "M-004",
          memberType: "active_tenant",
          salutation: "Herr",
          firstName: "Heinrich",
          lastName: "Schulze",
          street: "Gartenweg 22",
          postalCode: "12345",
          city: "Berlin",
          phone: "030 987654",
          birthDate: "1951-02-10",
          joinedAt: "1996-05-01",
          preferredDispatch: "post",
          notes: "Keine E-Mail; wünscht Papierbescheide per Einwurf/Post.",
        },
        {
          tenantId: sonnenblick.id,
          memberNumber: "M-005",
          memberType: "active_tenant",
          salutation: "Frau",
          firstName: "Katrin",
          lastName: "Lehmann",
          street: "Waldstraße 5",
          postalCode: "12347",
          city: "Berlin",
          email: "k.lehmann@example.de",
          phone: "0176 4455667",
          birthDate: "1983-07-29",
          joinedAt: "2020-04-01",
          preferredDispatch: "email",
        },
        {
          tenantId: sonnenblick.id,
          memberNumber: "M-006",
          memberType: "active_tenant",
          salutation: "Herr",
          firstName: "Klaus",
          lastName: "Richter",
          street: "Parkring 3",
          postalCode: "12345",
          city: "Berlin",
          email: "wasserwart@sonnenblick.de",
          phone: "0173 7788990",
          birthDate: "1964-12-03",
          joinedAt: "2011-06-01",
          preferredDispatch: "email",
        },
        {
          tenantId: sonnenblick.id,
          memberNumber: "M-007",
          memberType: "active_tenant",
          salutation: "Frau",
          firstName: "Monika",
          lastName: "Hartmann",
          street: "Eichenweg 19",
          postalCode: "12345",
          city: "Berlin",
          email: "fachberater@sonnenblick.de",
          phone: "0174 2233445",
          birthDate: "1971-04-18",
          joinedAt: "2015-05-01",
          preferredDispatch: "email",
        },
        {
          tenantId: sonnenblick.id,
          memberNumber: "M-008",
          memberType: "passive",
          salutation: "Frau",
          firstName: "Ingrid",
          lastName: "Krüger",
          street: "Hauptstraße 91",
          postalCode: "12345",
          city: "Berlin",
          email: "ingrid.krueger@example.de",
          birthDate: "1948-08-12",
          joinedAt: "1992-01-01",
          preferredDispatch: "post",
          notes: "Förderndes Mitglied ohne eigene Parzelle.",
        },
        {
          tenantId: sonnenblick.id,
          memberNumber: "M-009",
          memberType: "honorary",
          salutation: "Herr",
          firstName: "Werner",
          lastName: "Hoffmann",
          street: "Ahornweg 7",
          postalCode: "12345",
          city: "Berlin",
          birthDate: "1942-01-25",
          joinedAt: "1981-04-01",
          preferredDispatch: "post",
          notes: "Langjähriger Ehrenvorsitzender.",
        },
        {
          tenantId: sonnenblick.id,
          memberNumber: "M-010",
          memberType: "applicant",
          salutation: "Frau",
          firstName: "Elena",
          lastName: "Neumann",
          street: "Kastanienallee 40",
          postalCode: "12345",
          city: "Berlin",
          email: "elena.neumann@example.de",
          phone: "0151 9988776",
          birthDate: "1990-06-15",
          preferredDispatch: "email",
        },
        {
          tenantId: sonnenblick.id,
          memberNumber: "M-011",
          memberType: "applicant",
          salutation: "Herr",
          firstName: "Markus",
          lastName: "Bauer",
          street: "Schillerplatz 2",
          postalCode: "12349",
          city: "Berlin",
          email: "m.bauer@example.de",
          phone: "0179 5566778",
          birthDate: "1987-10-08",
          preferredDispatch: "email",
        },
        {
          tenantId: sonnenblick.id,
          memberNumber: "M-012",
          memberType: "applicant",
          salutation: "Frau",
          firstName: "Hannah",
          lastName: "Vogel",
          street: "Ringbahnstraße 11",
          postalCode: "12345",
          city: "Berlin",
          email: "h.vogel@example.de",
          phone: "0160 1122998",
          birthDate: "1993-03-22",
          preferredDispatch: "email",
        },
      ])
      .returning();

    const memberByNum = Object.fromEntries(
      seededMembers.map((m) => [m.memberNumber!, m])
    );

    const leaseDefs: Array<{
      plotNumber: string;
      contractNumber: string;
      status: "active" | "terminated";
      startDate: string;
      terminationReceivedAt?: string;
      endDate?: string;
      primaryMember: string;
      coMember?: string;
      depositCents: number;
      depositStatus: "paid" | "pending";
    }> = [
      {
        plotNumber: "N-01",
        contractNumber: "UV-2014-001",
        status: "active",
        startDate: "2014-03-01",
        primaryMember: "M-001",
        coMember: "M-002",
        depositCents: 25000,
        depositStatus: "paid",
      },
      {
        plotNumber: "N-02",
        contractNumber: "UV-2017-014",
        status: "active",
        startDate: "2017-04-15",
        primaryMember: "M-003",
        depositCents: 25000,
        depositStatus: "paid",
      },
      {
        plotNumber: "N-03",
        contractNumber: "UV-1996-003",
        status: "terminated",
        startDate: "1996-05-01",
        terminationReceivedAt: "2026-07-28",
        endDate: "2026-11-30",
        primaryMember: "M-004",
        depositCents: 15000,
        depositStatus: "paid",
      },
      {
        plotNumber: "N-06",
        contractNumber: "UV-2020-009",
        status: "active",
        startDate: "2020-04-01",
        primaryMember: "M-005",
        depositCents: 30000,
        depositStatus: "paid",
      },
      {
        plotNumber: "S-01",
        contractNumber: "UV-2011-007",
        status: "active",
        startDate: "2011-06-01",
        primaryMember: "M-006",
        depositCents: 20000,
        depositStatus: "paid",
      },
      {
        plotNumber: "S-02",
        contractNumber: "UV-2015-011",
        status: "active",
        startDate: "2015-05-01",
        primaryMember: "M-007",
        depositCents: 25000,
        depositStatus: "paid",
      },
    ];

    for (const def of leaseDefs) {
      const plot = plotByNum[def.plotNumber];
      const primary = memberByNum[def.primaryMember];
      if (!plot || !primary) continue;

      const [createdLease] = await db
        .insert(leases)
        .values({
          tenantId: sonnenblick.id,
          plotId: plot.id,
          contractNumber: def.contractNumber,
          leaseType: "sublease",
          status: def.status,
          startDate: def.startDate,
          terminationReceivedAt: def.terminationReceivedAt ?? null,
          endDate: def.endDate ?? null,
          admissionFeeCents: 10000,
        })
        .returning();

      await db.insert(leaseParties).values({
        tenantId: sonnenblick.id,
        leaseId: createdLease.id,
        memberId: primary.id,
        role: "primary_tenant",
      });

      if (def.coMember && memberByNum[def.coMember]) {
        await db.insert(leaseParties).values({
          tenantId: sonnenblick.id,
          leaseId: createdLease.id,
          memberId: memberByNum[def.coMember].id,
          role: "co_tenant",
        });
      }

      await db.insert(securityDeposits).values({
        tenantId: sonnenblick.id,
        leaseId: createdLease.id,
        requiredAmountCents: def.depositCents,
        paidAmountCents: def.depositStatus === "paid" ? def.depositCents : 0,
        paidAt: def.depositStatus === "paid" ? def.startDate : null,
        custodyAccount: "Kautionskonto Berliner Volksbank",
        status: def.depositStatus,
      });
    }

    await db.insert(waitlistEntries).values([
      {
        tenantId: sonnenblick.id,
        memberId: memberByNum["M-010"].id,
        preferredFacilityId: nord.id,
        appliedAt: "2025-11-10",
        priorityScore: 95,
        minAreaSqm: 280,
        maxAreaSqm: 400,
        maxBudgetCents: 250000,
        status: "waiting",
        notes: "Familie mit Kind; sucht Parzelle in Anlage Nord mit Strom.",
      },
      {
        tenantId: sonnenblick.id,
        memberId: memberByNum["M-011"].id,
        preferredFacilityId: sued.id,
        appliedAt: "2026-01-18",
        priorityScore: 80,
        minAreaSqm: 350,
        maxAreaSqm: 500,
        maxBudgetCents: 180000,
        status: "invited",
        notes: "Besichtigung für S-03 für Samstag vereinbart.",
      },
      {
        tenantId: sonnenblick.id,
        memberId: memberByNum["M-012"].id,
        appliedAt: "2026-04-02",
        priorityScore: 65,
        minAreaSqm: 250,
        maxAreaSqm: 450,
        maxBudgetCents: 150000,
        status: "waiting",
        notes: "Flexibel bei Anlage Nord oder Süd.",
      },
    ]);
  }

  try {
    await ensureS3Bucket();
    console.log("S3-Bucket sichergestellt.");
  } catch (err) {
    console.warn("Hinweis: S3-Bucket konnte nicht erstellt werden:", err);
  }

  console.log("Seed abgeschlossen.");
  await pool.end();
}

main().catch((err) => {
  console.error("Seed fehlgeschlagen:", err);
  process.exit(1);
});
