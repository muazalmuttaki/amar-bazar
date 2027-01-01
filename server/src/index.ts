import 'dotenv/config';
import express, { Request, Response } from 'express';
import cors from 'cors';
import productRoutes from './routes/productRoutes';
import orderRoutes from './routes/orderRoutes';
import authRoutes from './routes/authRoutes';
import adminRoutes from './routes/adminRoutes';
import uploadRoutes from './routes/uploadRoutes';
import categoryRoutes from './routes/categoryRoutes';
import brandRoutes from './routes/brandRoutes';

const app = express();
const PORT = Number(process.env.PORT) || 5000;

// মিডলওয়্যার
app.use(cors());
app.use(express.json());

// টেস্ট রাউট
app.get('/', (req: Request, res: Response): void => {
  res.json({ message: 'Amar Bazar TypeScript ব্যাকএন্ড সার্ভার চলছে!' });
});

// API রাউটসমূহ
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/brands', brandRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);

// ভুল URL-এর জন্য 404 হ্যান্ডলার
app.use((req: Request, res: Response): void => {
  res.status(404).json({ message: 'এই API এন্ডপয়েন্টটি পাওয়া যায়নি।' });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
