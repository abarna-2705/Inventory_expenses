const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const { sequelize } = require('../src/config/database');
const SupplierCategories = require('../src/models/SupplierCategories');

const categories = [
  // Core Engineering & Infrastructure
  { name: 'Civil / Construction', description: 'Core Engineering & Infrastructure' },
  { name: 'Electrical', description: 'Core Engineering & Infrastructure' },
  { name: 'Electronics', description: 'Core Engineering & Infrastructure' },
  { name: 'Mechanical', description: 'Core Engineering & Infrastructure' },
  { name: 'Mechatronics', description: 'Core Engineering & Infrastructure' },
  { name: 'Instrumentation', description: 'Core Engineering & Infrastructure' },
  { name: 'Industrial Automation', description: 'Core Engineering & Infrastructure' },

  // IT & Technology
  { name: 'Software Development', description: 'IT & Technology' },
  { name: 'IT Services', description: 'IT & Technology' },
  { name: 'Networking & Infrastructure', description: 'IT & Technology' },
  { name: 'Cybersecurity', description: 'IT & Technology' },
  { name: 'Cloud Computing', description: 'IT & Technology' },
  { name: 'Artificial Intelligence (AI) & Machine Learning', description: 'IT & Technology' },
  { name: 'Data Analytics / Big Data', description: 'IT & Technology' },
  { name: 'SaaS (Software as a Service)', description: 'IT & Technology' },
  { name: 'Mobile App Development', description: 'IT & Technology' },
  { name: 'Web Development', description: 'IT & Technology' },

  // Telecom & Communication
  { name: 'Telecommunications', description: 'Telecom & Communication' },
  { name: 'Wireless Communication', description: 'Telecom & Communication' },
  { name: 'Fiber Optics / Broadband', description: 'Telecom & Communication' },
  { name: 'Satellite Communication', description: 'Telecom & Communication' },
  { name: 'IoT (Internet of Things)', description: 'Telecom & Communication' },

  // Manufacturing & Production
  { name: 'Electronics Manufacturing', description: 'Manufacturing & Production' },
  { name: 'Automobile Manufacturing', description: 'Manufacturing & Production' },
  { name: 'Heavy Machinery', description: 'Manufacturing & Production' },
  { name: 'Consumer Goods Production', description: 'Manufacturing & Production' },
  { name: 'Industrial Equipment', description: 'Manufacturing & Production' },
  { name: 'Textile Manufacturing', description: 'Manufacturing & Production' },

  // Energy & Utilities
  { name: 'Power Generation (Thermal, Hydro, Nuclear)', description: 'Energy & Utilities' },
  { name: 'Renewable Energy (Solar, Wind)', description: 'Energy & Utilities' },
  { name: 'Electrical Distribution', description: 'Energy & Utilities' },
  { name: 'Oil & Gas', description: 'Energy & Utilities' },
  { name: 'Energy Storage (Batteries)', description: 'Energy & Utilities' },

  // Transportation & Logistics
  { name: 'Railways', description: 'Transportation & Logistics' },
  { name: 'Logistics & Supply Chain', description: 'Transportation & Logistics' },
  { name: 'Shipping & Maritime', description: 'Transportation & Logistics' },
  { name: 'Aviation', description: 'Transportation & Logistics' },
  { name: 'Road Transport', description: 'Transportation & Logistics' },

  // Real Estate & Infrastructure
  { name: 'Real Estate Development', description: 'Real Estate & Infrastructure' },
  { name: 'Smart Cities', description: 'Real Estate & Infrastructure' },
  { name: 'Urban Infrastructure', description: 'Real Estate & Infrastructure' },
  { name: 'Interior Design & Architecture', description: 'Real Estate & Infrastructure' },

  // Business & Commercial Services
  { name: 'E-commerce', description: 'Business & Commercial Services' },
  { name: 'Retail', description: 'Business & Commercial Services' },
  { name: 'Wholesale Distribution', description: 'Business & Commercial Services' },
  { name: 'Marketing & Advertising', description: 'Business & Commercial Services' },
  { name: 'Consulting', description: 'Business & Commercial Services' },

  // Finance & Legal
  { name: 'Banking', description: 'Finance & Legal' },
  { name: 'Insurance', description: 'Finance & Legal' },
  { name: 'FinTech', description: 'Finance & Legal' },
  { name: 'Investment Firms', description: 'Finance & Legal' },
  { name: 'Legal Services', description: 'Finance & Legal' },

  // Healthcare & Life Sciences
  { name: 'Hospitals & Clinics', description: 'Healthcare & Life Sciences' },
  { name: 'Pharmaceuticals', description: 'Healthcare & Life Sciences' },
  { name: 'Medical Devices', description: 'Healthcare & Life Sciences' },
  { name: 'Biotechnology', description: 'Healthcare & Life Sciences' },

  // Education & Training
  { name: 'EdTech', description: 'Education & Training' },
  { name: 'Training Institutes', description: 'Education & Training' },
  { name: 'Corporate Training', description: 'Education & Training' },

  // Hospitality & Tourism
  { name: 'Hotels', description: 'Hospitality & Tourism' },
  { name: 'Restaurants', description: 'Hospitality & Tourism' },
  { name: 'Travel & Tourism', description: 'Hospitality & Tourism' },

  // Agriculture & Food
  { name: 'Agriculture', description: 'Agriculture & Food' },
  { name: 'Food Processing', description: 'Agriculture & Food' },
  { name: 'Dairy & Poultry', description: 'Agriculture & Food' },
  { name: 'AgriTech', description: 'Agriculture & Food' },

  // Media & Entertainment
  { name: 'Film & TV Production', description: 'Media & Entertainment' },
  { name: 'Gaming', description: 'Media & Entertainment' },
  { name: 'Digital Content Creation', description: 'Media & Entertainment' },
  { name: 'Animation & VFX', description: 'Media & Entertainment' },

  // Electronics & Consumer Devices
  { name: 'Televisions', description: 'Electronics & Consumer Devices' },
  { name: 'Home Entertainment Systems', description: 'Electronics & Consumer Devices' },
  { name: 'Headphones', description: 'Electronics & Consumer Devices' },
  { name: 'Speakers', description: 'Electronics & Consumer Devices' },
  { name: 'Home Audio & Theater', description: 'Electronics & Consumer Devices' },
  { name: 'Cameras', description: 'Electronics & Consumer Devices' },
  { name: 'DSLR Cameras', description: 'Electronics & Consumer Devices' },
  { name: 'Security Cameras', description: 'Electronics & Consumer Devices' },
  { name: 'Camera Accessories', description: 'Electronics & Consumer Devices' },
  { name: 'Musical Instruments & Professional Audio', description: 'Electronics & Consumer Devices' },
  { name: 'Gaming Consoles', description: 'Electronics & Consumer Devices' },
  { name: 'Wearables', description: 'Electronics & Consumer Devices' },
  { name: 'Grooming Devices', description: 'Electronics & Consumer Devices' },
  { name: 'Mobile Cases & Accessories', description: 'Electronics & Consumer Devices' },
  { name: 'Power Bank', description: 'Electronics & Consumer Devices' },
  { name: 'Chargers', description: 'Electronics & Consumer Devices' },
  { name: 'Smart Devices', description: 'Electronics & Consumer Devices' },
  { name: 'Gaming Hub', description: 'Electronics & Consumer Devices' },
  { name: 'Laptops', description: 'Electronics & Consumer Devices' },
  { name: 'Tablets', description: 'Electronics & Consumer Devices' },
  { name: 'IT Peripherals', description: 'Electronics & Consumer Devices' },
  { name: 'Monitors', description: 'Electronics & Consumer Devices' },
  { name: 'Desktops', description: 'Electronics & Consumer Devices' },
  { name: 'Computer Accessories', description: 'Electronics & Consumer Devices' },
  { name: 'Drives & Storage', description: 'Electronics & Consumer Devices' },
  { name: 'Printers & Ink', description: 'Electronics & Consumer Devices' },
  { name: 'Networking Devices', description: 'Electronics & Consumer Devices' },
  { name: 'Components', description: 'Electronics & Consumer Devices' },

  // Others
  { name: 'Robotics', description: 'Others' },
  { name: 'Computer Vision', description: 'Others' },
  { name: 'Smart Surveillance Systems', description: 'Others' },
  { name: 'AI-based Automation', description: 'Others' },
  { name: 'Smart Transportation Systems', description: 'Others' },
  { name: 'Defense & Security Tech', description: 'Others' },
];

async function seed() {
  try {
    await sequelize.authenticate();
    console.log('Connected to database.');

    // Disable FK checks so we can clear categories even if suppliers reference old IDs
    await sequelize.query('PRAGMA foreign_keys = OFF');

    // Delete all existing categories
    await SupplierCategories.destroy({ where: {} });
    console.log('Cleared existing categories.');

    // Insert new categories
    const created = await SupplierCategories.bulkCreate(categories, { ignoreDuplicates: true });
    console.log(`Inserted ${created.length} categories.`);

    await sequelize.query('PRAGMA foreign_keys = ON');

    await sequelize.close();
    console.log('Done.');
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exit(1);
  }
}

seed();
