import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const cloudinaryImage = (publicId: string) =>
  `https://res.cloudinary.com/fqoj6v2t/image/upload/f_auto,q_auto/${publicId}`;

const categories = [
  { name: 'Pizza', imageUrl: cloudinaryImage('kwamadhe/menu/margherita-pizza') },
  { name: 'Burgers', imageUrl: cloudinaryImage('kwamadhe/menu/beef-burger') },
  { name: 'Chicken', imageUrl: cloudinaryImage('kwamadhe/menu/quarter-chicken-chips') },
  { name: 'African', imageUrl: cloudinaryImage('kwamadhe/menu/nyama-choma-platter') },
  { name: 'Chinese', imageUrl: cloudinaryImage('kwamadhe/menu/beef-fried-rice') },
  { name: 'Indian', imageUrl: cloudinaryImage('kwamadhe/menu/chicken-tikka-masala') },
  { name: 'Desserts', imageUrl: cloudinaryImage('kwamadhe/menu/chocolate-cake-slice') },
  { name: 'Drinks', imageUrl: cloudinaryImage('kwamadhe/menu/fresh-passion-juice') },
];

const menu = [
  { name: 'Margherita Pizza', category: 'Pizza', price: 950, description: 'Margherita pizza topped with melted mozzarella, tomato and fresh basil.', image: 'margherita-pizza', preparationTime: 20 },
  { name: 'Pepperoni Pizza', category: 'Pizza', price: 1150, description: 'Golden pepperoni pizza with melted cheese and a crisp crust.', image: 'pepperoni-pizza', preparationTime: 20 },
  { name: 'Chicken Burger', category: 'Burgers', price: 550, description: 'Crispy chicken burger with fresh lettuce and tomato.', image: 'chicken-burger', preparationTime: 20 },
  { name: 'Beef Burger', category: 'Burgers', price: 600, description: 'Juicy beef burger with cheese, lettuce and tomato.', image: 'beef-burger', preparationTime: 20 },
  { name: 'Quarter Chicken & Chips', category: 'Chicken', price: 650, description: 'Quarter grilled chicken served with golden chips.', image: 'quarter-chicken-chips', preparationTime: 25 },
  { name: 'Half Chicken & Ugali', category: 'Chicken', price: 850, description: 'Half grilled chicken served with traditional Kenyan ugali.', image: 'half-chicken-ugali', preparationTime: 30 },
  { name: 'Nyama Choma Platter', category: 'African', price: 1200, description: 'Kenyan nyama choma platter with fresh kachumbari.', image: 'nyama-choma-platter', preparationTime: 30 },
  { name: 'Ugali & Sukuma Wiki', category: 'African', price: 350, description: 'Kenyan ugali served with sautéed sukuma wiki.', image: 'ugali-sukuma-wiki', preparationTime: 18 },
  { name: 'Beef Fried Rice', category: 'Chinese', price: 700, description: 'Beef fried rice with colourful vegetables.', image: 'beef-fried-rice', preparationTime: 20 },
  { name: 'Sweet & Sour Chicken', category: 'Chinese', price: 750, description: 'Sweet and sour chicken with colourful vegetables.', image: 'sweet-sour-chicken', preparationTime: 25 },
  { name: 'Chicken Tikka Masala', category: 'Indian', price: 900, description: 'Chicken tikka masala in a rich creamy sauce.', image: 'chicken-tikka-masala', preparationTime: 25 },
  { name: 'Vegetable Biryani', category: 'Indian', price: 650, description: 'Fragrant vegetable biryani with colourful rice and spices.', image: 'vegetable-biryani', preparationTime: 25 },
  { name: 'Chocolate Cake Slice', category: 'Desserts', price: 350, description: 'Rich chocolate cake slice with a moist layered interior.', image: 'chocolate-cake-slice', preparationTime: 5 },
  { name: 'Fruit Salad', category: 'Desserts', price: 300, description: 'Fresh fruit salad with colourful seasonal fruit.', image: 'fruit-salad', preparationTime: 5 },
  { name: 'Fresh Passion Juice', category: 'Drinks', price: 250, description: 'Fresh passion fruit juice served in a clear glass.', image: 'fresh-passion-juice', preparationTime: 5 },
  { name: 'Soda 500ml', category: 'Drinks', price: 100, description: 'Chilled soft drink in a 500ml bottle with condensation.', image: 'soda-500ml', preparationTime: 2 },
];

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');

  const restaurant = await prisma.restaurant.findFirst({
    where: { name: 'KwaMadhe Kitchen' },
    select: { id: true },
  });
  if (!restaurant) throw new Error('KwaMadhe Kitchen was not found; refusing to create a second restaurant.');

  const categoryIds = new Map<string, string>();
  for (const category of categories) {
    const record = await prisma.category.upsert({
      where: { name: category.name },
      update: { imageUrl: category.imageUrl },
      create: category,
    });
    categoryIds.set(category.name, record.id);
  }

  const restoredIds: string[] = [];
  for (const item of menu) {
    const categoryId = categoryIds.get(item.category);
    if (!categoryId) throw new Error(`Missing category: ${item.category}`);
    const existing = await prisma.food.findFirst({
      where: { name: item.name, restaurantId: restaurant.id },
      select: { id: true },
    });
    const data = {
      name: item.name,
      description: item.description,
      imageUrl: cloudinaryImage(`kwamadhe/menu/${item.image}`),
      price: item.price,
      preparationTime: item.preparationTime,
      isAvailable: true,
      categoryId,
    };
    const food = existing
      ? await prisma.food.update({ where: { id: existing.id }, data })
      : await prisma.food.create({
          data: { ...data, restaurantId: restaurant.id, rating: 4.7 },
        });
    restoredIds.push(food.id);
  }

  // Keep old rows for historical references, but remove non-catalogue dishes from the live menu.
  const deactivated = await prisma.food.updateMany({
    where: { restaurantId: restaurant.id, id: { notIn: restoredIds } },
    data: { isAvailable: false },
  });

  await prisma.restaurant.update({
    where: { id: restaurant.id },
    data: { coverImageUrl: cloudinaryImage('kwamadhe/hero/kwamadhe-home-hero') },
  });

  console.log(JSON.stringify({
    restaurantId: restaurant.id,
    restoredProducts: restoredIds.length,
    categories: categories.length,
    deactivatedLegacyProducts: deactivated.count,
    action: 'Existing rows retained; no users, orders, payments, or order items deleted.',
  }, null, 2));
}

main()
  .catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(async () => { await prisma.$disconnect(); });
