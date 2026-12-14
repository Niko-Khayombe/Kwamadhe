import { PrismaClient, DiscountType } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const CATEGORIES = [
  'Pizza',
  'Burgers',
  'Chicken',
  'African',
  'Chinese',
  'Indian',
  'Desserts',
  'Drinks',
];

const RESTAURANTS = [
  {
    name: 'Nairobi Bites',
    cuisineType: 'African',
    location: 'Westlands, Nairobi',
  },
  {
    name: "Mama Nia's Kitchen",
    cuisineType: 'African',
    location: 'Kilimani, Nairobi',
  },
  {
    name: 'Savanna Grill',
    cuisineType: 'Grill',
    location: 'Kileleshwa, Nairobi',
  },
  {
    name: 'Chicken Inn',
    cuisineType: 'Chicken',
    location: 'Ngong Road, Nairobi',
  },
  {
    name: 'Spice Route',
    cuisineType: 'Indian',
    location: 'Parklands, Nairobi',
  },
];

const FOODS_BY_CATEGORY: Record<string, { name: string; price: number }[]> = {
  Pizza: [
    { name: 'Margherita Pizza', price: 950 },
    { name: 'Pepperoni Pizza', price: 1150 },
  ],
  Burgers: [
    { name: 'Chicken Burger', price: 550 },
    { name: 'Beef Burger', price: 600 },
  ],
  Chicken: [
    { name: 'Quarter Chicken & Chips', price: 650 },
    { name: 'Half Chicken & Ugali', price: 850 },
  ],
  African: [
    { name: 'Nyama Choma Platter', price: 1200 },
    { name: 'Ugali & Sukuma Wiki', price: 350 },
  ],
  Chinese: [
    { name: 'Beef Fried Rice', price: 700 },
    { name: 'Sweet & Sour Chicken', price: 750 },
  ],
  Indian: [
    { name: 'Chicken Tikka Masala', price: 900 },
    { name: 'Vegetable Biryani', price: 650 },
  ],
  Desserts: [
    { name: 'Chocolate Cake Slice', price: 350 },
    { name: 'Fruit Salad', price: 300 },
  ],
  Drinks: [
    { name: 'Fresh Passion Juice', price: 250 },
    { name: 'Soda 500ml', price: 100 },
  ],
};

async function main() {
  const isProduction = process.env.NODE_ENV === 'production';
  if (isProduction && process.env.ALLOW_DEMO_SEED !== 'true') {
    throw new Error(
      'Demo seeding is disabled in production. Set ALLOW_DEMO_SEED=true only after explicit approval.',
    );
  }

  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const customerPassword = process.env.SEED_CUSTOMER_PASSWORD;
  if (isProduction && (!adminPassword || !customerPassword)) {
    throw new Error(
      'SEED_ADMIN_PASSWORD and SEED_CUSTOMER_PASSWORD are required for production demo seeding.',
    );
  }

  console.log('Seeding KwaMadhe demo catalogue...');
  const adminPasswordHash = await bcrypt.hash(
    adminPassword || 'Admin@12345',
    12,
  );
  const customerPasswordHash = await bcrypt.hash(
    customerPassword || 'Customer@12345',
    12,
  );

  await prisma.$transaction(async (tx) => {
    const categories = await Promise.all(
      CATEGORIES.map((name) =>
        tx.category.upsert({
          where: { name },
          update: {},
          create: { name },
        }),
      ),
    );
    const categoryByName = Object.fromEntries(
      categories.map((category) => [category.name, category]),
    );

    for (const restaurantData of RESTAURANTS) {
      const existingRestaurant = await tx.restaurant.findFirst({
        where: { name: restaurantData.name },
      });
      const restaurant = existingRestaurant
        ? await tx.restaurant.update({
            where: { id: existingRestaurant.id },
            data: {
              description: `${restaurantData.name} — freshly prepared meals delivered across Nairobi.`,
              location: restaurantData.location,
              cuisineType: restaurantData.cuisineType,
              deliveryTimeMin: 20,
              deliveryTimeMax: 40,
              deliveryFee: 150,
              isOpen: true,
            },
          })
        : await tx.restaurant.create({
            data: {
              ...restaurantData,
              description: `${restaurantData.name} — freshly prepared meals delivered across Nairobi.`,
              deliveryTimeMin: 20,
              deliveryTimeMax: 40,
              deliveryFee: 150,
              rating: 0,
              isOpen: true,
            },
          });

      for (const categoryName of CATEGORIES) {
        for (const item of FOODS_BY_CATEGORY[categoryName]) {
          const existingFood = await tx.food.findFirst({
            where: {
              name: item.name,
              restaurantId: restaurant.id,
              categoryId: categoryByName[categoryName].id,
            },
          });
          const foodData = {
            description: `Freshly prepared ${item.name.toLowerCase()} from ${restaurant.name}.`,
            price: item.price,
            preparationTime: 20,
            isAvailable: true,
          };
          if (existingFood) {
            await tx.food.update({
              where: { id: existingFood.id },
              data: foodData,
            });
          } else {
            await tx.food.create({
              data: {
                ...foodData,
                name: item.name,
                restaurantId: restaurant.id,
                categoryId: categoryByName[categoryName].id,
              },
            });
          }
        }
      }
    }

    await tx.user.upsert({
      where: { email: process.env.SEED_ADMIN_EMAIL || 'admin@kwamadhe.co.ke' },
      update: { passwordHash: adminPasswordHash, role: 'ADMIN' },
      create: {
        firstName: 'KwaMadhe',
        lastName: 'Admin',
        email: process.env.SEED_ADMIN_EMAIL || 'admin@kwamadhe.co.ke',
        phone: '+254700000000',
        passwordHash: adminPasswordHash,
        role: 'ADMIN',
      },
    });

    const demoCustomers = [
      {
        firstName: 'Asha',
        lastName: 'Mwangi',
        email: 'asha@example.com',
        phone: '+254711111111',
      },
      {
        firstName: 'Brian',
        lastName: 'Otieno',
        email: 'brian@example.com',
        phone: '+254722222222',
      },
      {
        firstName: 'Cynthia',
        lastName: 'Wanjiru',
        email: 'cynthia@example.com',
        phone: '+254733333333',
      },
    ];
    for (const customer of demoCustomers) {
      await tx.user.upsert({
        where: { email: customer.email },
        update: { passwordHash: customerPasswordHash },
        create: {
          ...customer,
          passwordHash: customerPasswordHash,
          role: 'CUSTOMER',
        },
      });
    }

    await tx.coupon.upsert({
      where: { code: 'WELCOME10' },
      update: {},
      create: {
        code: 'WELCOME10',
        discountType: DiscountType.PERCENTAGE,
        discountValue: 10,
        minimumOrder: 500,
        maximumDiscount: 300,
        usageLimit: 100,
        isActive: true,
      },
    });
    await tx.coupon.upsert({
      where: { code: 'FREESHIP' },
      update: {},
      create: {
        code: 'FREESHIP',
        discountType: DiscountType.FIXED_AMOUNT,
        discountValue: 150,
        minimumOrder: 1000,
        isActive: true,
      },
    });
  });

  console.log('KwaMadhe demo seed complete.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
