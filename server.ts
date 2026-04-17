import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import nodemailer from 'nodemailer';
import admin from 'firebase-admin';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Firebase Admin
if (!admin.apps.length) {
    admin.initializeApp({
        projectId: process.env.FIREBASE_PROJECT_ID || 'mondo-app',
    });
}
const db = admin.firestore();

async function startServer() {
    const app = express();
    const PORT = 3000;

    app.use(express.json());

    // API Routes
    app.post('/api/auth/send-code', async (req, res) => {
        const { email } = req.body;
        
        if (!email) return res.status(400).json({ error: 'Target email required' });

        const code = Math.floor(100000 + Math.random() * 900000).toString();
        
        try {
            // Save code to Firestore with TTL (5 minutes)
            const expiresAt = Date.now() + 5 * 60 * 1000;
            await db.collection('verificationCodes').doc(email).set({
                code,
                expiresAt,
                createdAt: admin.firestore.FieldValue.serverTimestamp()
            });

            // Real Gmail Integration
            const user = process.env.TRANSPORTER_EMAIL;
            const pass = process.env.TRANSPORTER_PASSWORD;

            if (!user || !pass || user === 'A' || pass === 'A') {
                throw new Error('GMAIL_CONFIG_MISSING: Пожалуйста, настройте TRANSPORTER_EMAIL и TRANSPORTER_PASSWORD (пароль приложения) в настройках AI Studio.');
            }

            const transporter = nodemailer.createTransport({
                service: 'gmail',
                auth: { user, pass },
            });

            const mailOptions = {
                from: `"Mondo Security" <${user}>`,
                to: email,
                subject: 'Mondo: Ваш код подтверждения',
                html: `
                    <div style="font-family: sans-serif; background: #000; color: #fff; padding: 40px; border-radius: 20px; border: 1px solid #333;">
                        <h1 style="color: #ef4444; font-style: italic; font-weight: 900; letter-spacing: -2px;">MONDO</h1>
                        <p style="font-size: 16px; color: #888;">Ваш секретный код доступа:</p>
                        <div style="font-size: 48px; font-weight: 900; color: #ef4444; letter-spacing: 12px; margin: 30px 0; border: 1px dashed #444; padding: 20px; text-align: center; border-radius: 12px;">${code}</div>
                        <p style="color: #555; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">Код действителен 5 минут. Не передавайте его третьим лицам.</p>
                    </div>
                `
            };

            await transporter.sendMail(mailOptions);
            res.json({ success: true, message: 'Code sent' });
        } catch (error: any) {
            console.error('Send code error:', error.message);
            res.status(500).json({ error: error.message || 'Ошибка отправки кода' });
        }
    });

    app.post('/api/auth/verify-code', async (req, res) => {
        const { email, code } = req.body;

        if (!email || !code) return res.status(400).json({ error: 'Email and code required' });

        try {
            const doc = await db.collection('verificationCodes').doc(email).get();
            if (!doc.exists) return res.status(400).json({ error: 'Код не найден или истек' });

            const data = doc.data();
            if (data?.expiresAt < Date.now()) {
                await db.collection('verificationCodes').doc(email).delete();
                return res.status(400).json({ error: 'Срок действия кода истек' });
            }

            if (data?.code !== code) {
                return res.status(400).json({ error: 'Неверный код' });
            }

            await db.collection('verificationCodes').doc(email).delete();
            res.json({ success: true });
        } catch (error) {
            res.status(500).json({ error: 'Ошибка верификации' });
        }
    });

    // Vite Integration
    if (process.env.NODE_ENV !== 'production') {
        const vite = await createViteServer({
            server: { middlewareMode: true },
            appType: 'spa',
        });
        app.use(vite.middlewares);
    } else {
        const distPath = path.join(process.cwd(), 'dist');
        app.use(express.static(distPath));
        app.get('*all', (req, res) => {
            res.sendFile(path.join(distPath, 'index.html'));
        });
    }

    app.listen(PORT, '0.0.0.0', () => {
        console.log(`Server running on http://localhost:${PORT}`);
    });
}

startServer();
