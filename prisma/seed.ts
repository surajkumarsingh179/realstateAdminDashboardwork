import { PrismaClient } from "@prisma/client";
import argon2 from "argon2";

const prisma = new PrismaClient();

async function hash(pw: string) {
  return argon2.hash(pw, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
  });
}

async function main() {
  console.log("Seeding BrokerCRM database...");

  const defaultPass = process.env.SEED_DEFAULT_PASSWORD || "BrokerCRM@2026";
  const adminHash = await hash(defaultPass);

  // 1. Firm Settings
  const existingSettings = await prisma.firmSettings.findFirst();
  if (!existingSettings) {
    await prisma.firmSettings.create({
      data: {
        firmName: "BrokerFirm Realty Pvt Ltd",
        email: "contact@brokerfirm.com",
        phone: "+91 22 4000 8800",
        address: "14th Floor, One BKC, Bandra Kurla Complex",
        city: "Mumbai",
        reraNumber: "A51900012345",
        website: "https://brokerfirm.com",
      },
    });
  }

  // 2. Users (Super Admin, Operations Manager, 3 Brokers)
  const superAdmin = await prisma.user.upsert({
    where: { email: "admin@brokerfirm.com" },
    update: {},
    create: {
      name: "Aarav Khanna",
      email: "admin@brokerfirm.com",
      passwordHash: adminHash,
      role: "SUPER_ADMIN",
      phone: "+91 98200 10001",
      isActive: true,
    },
  });

  const opsManager = await prisma.user.upsert({
    where: { email: "ops@brokerfirm.com" },
    update: {},
    create: {
      name: "Neha Kulkarni",
      email: "ops@brokerfirm.com",
      passwordHash: adminHash,
      role: "OPERATIONS_MANAGER",
      phone: "+91 98200 10002",
      isActive: true,
    },
  });

  const brokerInputs = [
    {
      name: "Priya Sharma",
      email: "priya@brokerfirm.com",
      phone: "+91 98200 20001",
      specialization: "Luxury Residential & Penthouses",
      experience: 7,
    },
    {
      name: "Rahul Singh",
      email: "rahul@brokerfirm.com",
      phone: "+91 98200 20002",
      specialization: "Villas & High-End Plots",
      experience: 5,
    },
    {
      name: "Ananya Desai",
      email: "ananya@brokerfirm.com",
      phone: "+91 98200 20003",
      specialization: "Commercial Spaces & Tech Parks",
      experience: 6,
    },
  ];

  const brokers = [];
  for (const b of brokerInputs) {
    const user = await prisma.user.upsert({
      where: { email: b.email },
      update: {},
      create: {
        name: b.name,
        email: b.email,
        passwordHash: adminHash,
        role: "BROKER",
        phone: b.phone,
        isActive: true,
      },
    });
    const broker = await prisma.broker.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        phone: b.phone,
        specialization: b.specialization,
        experience: b.experience,
      },
    });
    brokers.push(broker);
  }

  // Only seed sample CRM records if none exist
  const leadCount = await prisma.lead.count();
  if (leadCount === 0) {
    const now = new Date();
    const daysAgo = (d: number) => new Date(now.getTime() - d * 86400000);
    const daysAhead = (d: number) => new Date(now.getTime() + d * 86400000);

    const properties = await Promise.all([
      prisma.property.create({
        data: {
          title: "Sea-Facing 3BHK Sky Residence",
          description: "Spacious sea-facing 3BHK apartment in Bandra West with private deck, modular kitchen, and 2 covered parking slots.",
          propertyType: "APARTMENT",
          listingType: "SALE",
          price: 9200000,
          city: "Mumbai",
          address: "Pali Hill, Bandra West, Mumbai",
          bedrooms: 3,
          bathrooms: 3,
          area: 1850,
          images: [],
          status: "AVAILABLE",
        },
      }),
      prisma.property.create({
        data: {
          title: "Vasant Vihar Signature Villa",
          description: "Independent 5BHK luxury villa with landscaped garden, home office, and private elevator.",
          propertyType: "VILLA",
          listingType: "SALE",
          price: 16500000,
          city: "Delhi",
          address: "Block C, Vasant Vihar, New Delhi",
          bedrooms: 5,
          bathrooms: 6,
          area: 4800,
          images: [],
          status: "SOLD",
        },
      }),
      prisma.property.create({
        data: {
          title: "Whitefield Grade-A Commercial Suite",
          description: "Ready-to-move-in Grade-A office floor near ITPL Metro with 65 workstations and conference suites.",
          propertyType: "COMMERCIAL",
          listingType: "RENT",
          price: 450000,
          city: "Bangalore",
          address: "ITPL Main Road, Whitefield, Bangalore",
          bedrooms: 0,
          bathrooms: 4,
          area: 6200,
          images: [],
          status: "AVAILABLE",
        },
      }),
      prisma.property.create({
        data: {
          title: "Worli Penthouse with Infinity Terrace",
          description: "Duplex penthouse offering panoramic Arabian Sea views, private plunge pool, and concierge services.",
          propertyType: "PENTHOUSE",
          listingType: "SALE",
          price: 26000000,
          city: "Mumbai",
          address: "Dr. Annie Besant Road, Worli, Mumbai",
          bedrooms: 4,
          bathrooms: 5,
          area: 4200,
          images: [],
          status: "AVAILABLE",
        },
      }),
    ]);

    const leads = await Promise.all([
      prisma.lead.create({
        data: {
          name: "Arjun Mehta",
          email: "arjun.mehta@gmail.com",
          phone: "+91 98765 43210",
          city: "Mumbai",
          budget: 9000000,
          propertyType: "APARTMENT",
          status: "HOT",
          priority: "HIGH",
          source: "Website",
          assignedBrokerId: brokers[0].id,
          followUpDate: daysAhead(1),
          notes: "Looking for 3BHK in Bandra or Andheri. Pre-approved financing.",
          createdAt: daysAgo(1),
        },
      }),
      prisma.lead.create({
        data: {
          name: "Sunita Kapoor",
          email: "sunita.k@yahoo.com",
          phone: "+91 87654 32109",
          city: "Delhi",
          budget: 16500000,
          propertyType: "VILLA",
          status: "CONVERTED",
          priority: "HIGH",
          source: "Referral",
          assignedBrokerId: brokers[1].id,
          followUpDate: daysAgo(2),
          notes: "Closed deal for Vasant Vihar Signature Villa.",
          createdAt: daysAgo(6),
        },
      }),
      prisma.lead.create({
        data: {
          name: "Vikram Patel",
          email: "vikram.patel@outlook.com",
          phone: "+91 76543 21098",
          city: "Bangalore",
          budget: 5000000,
          propertyType: "COMMERCIAL",
          status: "CONTACTED",
          priority: "MEDIUM",
          source: "MagicBricks",
          assignedBrokerId: brokers[2].id,
          followUpDate: daysAhead(2),
          notes: "Evaluating commercial lease near Whitefield.",
          createdAt: daysAgo(3),
        },
      }),
      prisma.lead.create({
        data: {
          name: "Meera Joshi",
          email: "meera.j@gmail.com",
          phone: "+91 65432 10987",
          city: "Mumbai",
          budget: 25000000,
          propertyType: "PENTHOUSE",
          status: "NEW",
          priority: "HIGH",
          source: "99acres",
          assignedBrokerId: brokers[0].id,
          followUpDate: daysAhead(1),
          notes: "Interested in Worli sea-facing penthouse.",
          createdAt: daysAgo(0),
        },
      }),
      prisma.lead.create({
        data: {
          name: "Rohan Verma",
          email: "rohan.verma@gmail.com",
          phone: "+91 91234 56789",
          city: "Pune",
          budget: 6500000,
          propertyType: "TOWNHOUSE",
          status: "WARM",
          priority: "MEDIUM",
          source: "Instagram",
          assignedBrokerId: brokers[1].id,
          followUpDate: daysAhead(3),
          notes: "Prefers gated community near Koregaon Park.",
          createdAt: daysAgo(4),
        },
      }),
      prisma.lead.create({
        data: {
          name: "Kavita Iyer",
          email: "kavita.iyer@corp.in",
          phone: "+91 98111 22334",
          city: "Mumbai",
          budget: 12000000,
          propertyType: "APARTMENT",
          status: "COLD",
          priority: "LOW",
          source: "Cold Call",
          assignedBrokerId: null,
          followUpDate: daysAhead(5),
          notes: "Planning purchase next quarter.",
          createdAt: daysAgo(5),
        },
      }),
    ]);

    // Lead assignments
    await prisma.leadAssignment.createMany({
      data: [
        { leadId: leads[0].id, brokerId: brokers[0].id, assignedBy: opsManager.id },
        { leadId: leads[1].id, brokerId: brokers[1].id, assignedBy: opsManager.id },
        { leadId: leads[2].id, brokerId: brokers[2].id, assignedBy: superAdmin.id },
        { leadId: leads[3].id, brokerId: brokers[0].id, assignedBy: opsManager.id },
        { leadId: leads[4].id, brokerId: brokers[1].id, assignedBy: opsManager.id },
      ],
    });

    // Follow-ups (including an overdue one for reminder visibility)
    await prisma.followUp.createMany({
      data: [
        {
          leadId: leads[0].id,
          brokerId: brokers[0].id,
          scheduledAt: daysAhead(0),
          type: "CALL",
          notes: "Confirm Bandra site visit slot",
          status: "PENDING",
        },
        {
          leadId: leads[2].id,
          brokerId: brokers[2].id,
          scheduledAt: daysAgo(1),
          type: "MEETING",
          notes: "Send commercial floorplan proposal",
          status: "PENDING",
        },
        {
          leadId: leads[1].id,
          brokerId: brokers[1].id,
          scheduledAt: daysAgo(3),
          type: "CALL",
          notes: "Registration paperwork confirmation",
          status: "COMPLETED",
          completedAt: daysAgo(3),
        },
      ],
    });

    // Site visits
    await prisma.siteVisit.createMany({
      data: [
        {
          leadId: leads[0].id,
          propertyId: properties[0].id,
          brokerId: brokers[0].id,
          visitDate: daysAhead(1),
          status: "SCHEDULED",
          notes: "Client visiting with family at 4 PM",
        },
        {
          leadId: leads[3].id,
          propertyId: properties[3].id,
          brokerId: brokers[0].id,
          visitDate: daysAhead(2),
          status: "SCHEDULED",
          notes: "Private penthouse tour",
        },
        {
          leadId: leads[1].id,
          propertyId: properties[1].id,
          brokerId: brokers[1].id,
          visitDate: daysAgo(5),
          status: "COMPLETED",
          notes: "Final inspection completed prior to closing",
        },
      ],
    });

    // Transactions
    await prisma.transaction.create({
      data: {
        leadId: leads[1].id,
        propertyId: properties[1].id,
        brokerId: brokers[1].id,
        amount: 16500000,
        commission: 330000,
        status: "COMPLETED",
        transactionDate: daysAgo(2),
      },
    });

    // Activity logs
    await prisma.activityLog.createMany({
      data: [
        {
          userId: superAdmin.id,
          action: "SEED_INITIALIZED",
          entityType: "System",
          entityId: "seed",
        },
        {
          userId: opsManager.id,
          action: "LEAD_ASSIGNED",
          entityType: "Lead",
          entityId: leads[0].id,
        },
        {
          userId: brokers[1].userId,
          action: "LEAD_CONVERTED",
          entityType: "Lead",
          entityId: leads[1].id,
        },
      ],
    });
  }

  console.log("Seed completed successfully.");
  console.log("Seeded accounts (password:", defaultPass, "):");
  console.log(" - Super Admin:        admin@brokerfirm.com");
  console.log(" - Operations Manager: ops@brokerfirm.com");
  console.log(" - Brokers:            priya@brokerfirm.com, rahul@brokerfirm.com, ananya@brokerfirm.com");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
