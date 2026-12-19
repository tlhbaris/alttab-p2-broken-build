import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const products = [
  { name: 'Espresso Makinesi', description: 'Ev tipi 15 bar espresso makinesi', price: 1000, stock: 8, category: 'mutfak' },
  { name: 'Kahve Çekirdeği 1kg', description: 'Orta kavrum, Brezilya', price: 333.33, stock: 25, category: 'mutfak' },
  { name: 'French Press', description: '600 ml cam french press', price: 249.99, stock: 3, category: 'mutfak' },
  { name: 'Mekanik Klavye', description: 'TR Q düzen, kahverengi switch', price: 1333.33, stock: 4, category: 'elektronik' },
  { name: 'Kablosuz Mouse', description: 'Sessiz tıklama, 2.4 GHz', price: 216.67, stock: 40, category: 'elektronik' },
  { name: 'USB-C Hub', description: '7 port, HDMI 4K', price: 589.9, stock: 2, category: 'elektronik' },
  { name: 'Masa Lambası', description: 'LED, 3 renk sıcaklığı', price: 449.5, stock: 12, category: 'ev' },
  { name: 'Termos 500ml', description: 'Paslanmaz çelik, 12 saat sıcak tutar', price: 83.33, stock: 60, category: 'outdoor' },
  { name: 'Kamp Sandalyesi', description: 'Katlanabilir, 120 kg taşıma', price: 899, stock: 1, category: 'outdoor' },
  { name: 'Not Defteri A5', description: 'Noktalı, 120 sayfa', price: 89.9, stock: 100, category: 'kirtasiye' },
]

async function main() {
  await prisma.$transaction(async (tx) => {
    // Demo data belongs only in an empty shop, even if seeded products were renamed.
    if (await tx.product.count() || await tx.customer.count() || await tx.coupon.count()) return

    await tx.product.createMany({ data: products })
    await tx.customer.create({ data: { email: 'demo@example.com', full_name: 'Demo Müşteri' } })
    await tx.coupon.createMany({
      data: [
        { code: 'HOSGELDIN10', percent: 10, active: true },
        { code: 'YILBASI25', percent: 25, active: true, minTotal: 500, expiresAt: new Date('2027-01-15') },
        { code: 'ESKI2023', percent: 30, active: false },
      ],
    })
  })

  console.log('seed ok')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
