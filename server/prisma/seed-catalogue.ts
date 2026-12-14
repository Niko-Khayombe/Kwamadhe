import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const cloudinaryImage = (publicId: string) => `https://res.cloudinary.com/fqoj6v2t/image/upload/f_auto,q_auto/${publicId}`;

const categories = [
  { name: 'African', imageUrl: cloudinaryImage('kwamadhe/menu/nyama-choma-platter') },
  { name: 'Burgers', imageUrl: cloudinaryImage('kwamadhe/menu/beef-burger') },
  { name: 'Chicken', imageUrl: cloudinaryImage('kwamadhe/menu/quarter-chicken-chips') },
  { name: 'Chinese', imageUrl: cloudinaryImage('kwamadhe/menu/beef-fried-rice') },
  { name: 'Desserts', imageUrl: cloudinaryImage('kwamadhe/menu/chocolate-cake-slice') },
  { name: 'Drinks', imageUrl: cloudinaryImage('kwamadhe/menu/fresh-passion-juice') },
  { name: 'Grills', imageUrl: cloudinaryImage('kwamadhe/menu/nyama-choma-platter') },
  { name: 'Indian', imageUrl: cloudinaryImage('kwamadhe/menu/chicken-tikka-masala') },
  { name: 'Kenyan Classics', imageUrl: cloudinaryImage('kwamadhe/menu/ugali-sukuma-wiki') },
  { name: 'Main Meals', imageUrl: cloudinaryImage('kwamadhe/menu/half-chicken-ugali') },
  { name: 'Pizza', imageUrl: cloudinaryImage('kwamadhe/menu/margherita-pizza') },
  { name: 'Sides', imageUrl: cloudinaryImage('kwamadhe/menu/quarter-chicken-chips') },
];

const menu = [
  { name: 'Beef Pilau', category: 'Kenyan Classics', price: 650, description: 'Fragrant Swahili-style rice with tender beef and warming spices.', imageUrl: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?w=900&q=85', preparationTime: 25 },
  { name: 'Nyama Choma Platter', category: 'Grills', price: 1200, description: 'Chargrilled beef, kachumbari and a side of your choice.', imageUrl: cloudinaryImage('kwamadhe/menu/nyama-choma-platter'), preparationTime: 30 },
  { name: 'Chicken Pilau', category: 'Kenyan Classics', price: 580, description: 'Spiced rice cooked with tender chicken and fresh herbs.', imageUrl: 'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?w=900&q=85', preparationTime: 25 },
  { name: 'Beef Burger', category: 'Burgers', price: 550, description: 'Juicy grilled beef patty, lettuce, tomato and our house sauce.', imageUrl: cloudinaryImage('kwamadhe/menu/beef-burger'), preparationTime: 20 },
  { name: 'Grilled Chicken & Chips', category: 'Grills', price: 750, description: 'Herb-marinated grilled chicken served with golden chips.', imageUrl: cloudinaryImage('kwamadhe/menu/quarter-chicken-chips'), preparationTime: 25 },
  { name: 'Ugali & Sukuma Wiki', category: 'Kenyan Classics', price: 350, description: 'A comforting Kenyan staple with freshly sautéed greens.', imageUrl: cloudinaryImage('kwamadhe/menu/ugali-sukuma-wiki'), preparationTime: 18 },
  { name: 'Chicken Biryani', category: 'Main Meals', price: 850, description: 'Layered basmati rice with aromatic spices and chicken.', imageUrl: 'https://images.unsplash.com/photo-1563379091339-03246963d96c?w=900&q=85', preparationTime: 30 },
  { name: 'Masala Chips', category: 'Sides', price: 280, description: 'Crispy chips tossed in a tangy house masala.', imageUrl: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=900&q=85', preparationTime: 15 },
  { name: 'Kachumbari', category: 'Sides', price: 180, description: 'Fresh tomato, onion, coriander and a squeeze of lime.', imageUrl: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=900&q=85', preparationTime: 10 },
  { name: 'Chocolate Cake', category: 'Desserts', price: 320, description: 'Rich chocolate cake for a sweet finish.', imageUrl: cloudinaryImage('kwamadhe/menu/chocolate-cake-slice'), preparationTime: 5 },
  { name: 'Fresh Passion Juice', category: 'Drinks', price: 220, description: 'Chilled passion fruit juice, freshly blended.', imageUrl: cloudinaryImage('kwamadhe/menu/fresh-passion-juice'), preparationTime: 5 },
  { name: 'Fresh Mango Juice', category: 'Drinks', price: 220, description: 'Sweet mango juice served chilled.', imageUrl: 'https://images.unsplash.com/photo-1600271886742-f049cd451bba?w=900&q=85', preparationTime: 5 },
];

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
  console.log('Adding the KwaMadhe Kitchen demo catalogue (idempotent; no users or orders are changed).');

  const existingRestaurant = await prisma.restaurant.findFirst({ where: { name: 'KwaMadhe Kitchen' } });
  const restaurant = existingRestaurant
    ? await prisma.restaurant.update({ where: { id: existingRestaurant.id }, data: { coverImageUrl: cloudinaryImage('kwamadhe/hero/kwamadhe-home-hero') } })
    : await prisma.restaurant.create({
      data: {
        name: 'KwaMadhe Kitchen',
        description: 'Comforting Kenyan favourites, freshly prepared with love. Choose your meal, make it yours, and let us bring the good food to you.',
        logoUrl: '/favicon.svg',
        coverImageUrl: cloudinaryImage('kwamadhe/hero/kwamadhe-home-hero'),
        location: 'Nairobi, Kenya',
        cuisineType: 'Kenyan',
        deliveryTimeMin: 25,
        deliveryTimeMax: 45,
        deliveryFee: 150,
        rating: 4.8,
        isOpen: true,
        openingHours: 'Daily, 8:00 AM – 10:00 PM',
      },
    });

  const categoryRecords = new Map<string, string>();
  for (const category of categories) {
    const record = await prisma.category.upsert({
      where: { name: category.name },
      update: { imageUrl: category.imageUrl },
      create: category,
    });
    categoryRecords.set(category.name, record.id);
  }

  let created = 0;
  for (const item of menu) {
    const categoryId = categoryRecords.get(item.category)!;
    const existing = await prisma.food.findFirst({
      where: { name: item.name, restaurantId: restaurant.id, categoryId },
      select: { id: true },
    });
    if (existing) {
      await prisma.food.update({ where: { id: existing.id }, data: { imageUrl: item.imageUrl } });
      continue;
    }
    await prisma.food.create({
      data: {
        name: item.name,
        description: item.description,
        imageUrl: item.imageUrl,
        price: item.price,
        preparationTime: item.preparationTime,
        isAvailable: true,
        rating: 4.7,
        restaurantId: restaurant.id,
        categoryId,
      },
    });
    created += 1;
  }

  console.log(`KwaMadhe Kitchen catalogue ready. Added ${created} demo dishes across ${categories.length} categories. Existing users, orders, payments and menu records were left unchanged.`);
}

main()
  .catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(async () => { await prisma.$disconnect(); });
