const express = require('express');
const cors = require('cors');
const path = require('path');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = 'ecommerce-secret-key-2026';

// Persistent State Arrays (Transient In-Memory Replication Engine)
let USERS = [{ id: 'admin-1', email: 'admin@shop.io', password: 'password', role: 'admin' }];
let PRODUCTS = [
    { id: 'p1', title: 'Quantum X Wireless Headphones', price: 299.99, description: 'Next-generation active noise-cancelling headphones featuring acoustic soundscapes.', category: 'Audio', image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=600&q=80', stock: 15 },
    { id: 'p2', title: 'Apex Mechanical Keyboard', price: 149.50, description: 'Tactile hot-swappable switches with full custom addressable dynamic illumination profiles.', category: 'Peripherals', image: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=600&q=80', stock: 8 },
    { id: 'p3', title: 'Chrono Vanguard Timepiece', price: 520.00, description: 'Premium grade automated luxury chronograph engineered to withstand high pressure marine tracking.', category: 'Accessories', image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80', stock: 4 }
];
let ORDERS = [];

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Security Context Authorizers
const checkAuth = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Authentication missing.' });
    
    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ error: 'Token validation failure.' });
        req.user = user;
        next();
    });
};

const checkAdmin = (req, res, next) => {
    checkAuth(req, res, () => {
        if (req.user.role !== 'admin') return res.status(403).json({ error: 'Access restricted to administrators.' });
        next();
    });
};

// --- AUTH ROUTING ENDPOINTS ---
app.post('/api/auth/register', (req, res) => {
    const { email, password } = req.body;
    if (USERS.find(u => u.email === email)) return res.status(400).json({ error: 'Email registered.' });
    const newUser = { id: Date.now().toString(), email, password, role: 'customer' };
    USERS.push(newUser);
    const token = jwt.sign({ id: newUser.id, email: newUser.email, role: newUser.role }, JWT_SECRET);
    res.status(201).json({ token, email, role: newUser.role });
});

app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body;
    const user = USERS.find(u => u.email === email && u.password === password);
    if (!user) return res.status(400).json({ error: 'Invalid logging criteria.' });
    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET);
    res.json({ token, email: user.email, role: user.role });
});

// --- SHOPPING CATALÓG MANAGEMENT PRODUCTS ---
app.get('/api/products', (req, res) => res.json(PRODUCTS));

app.get('/api/products/:id', (req, res) => {
    const product = PRODUCTS.find(p => p.id === req.params.id);
    product ? res.json(product) : res.status(404).json({ error: 'Product missing.' });
});

app.post('/api/products', checkAdmin, (req, res) => {
    const p = req.body;
    const newP = { id: Date.now().toString(), title: p.title, price: parseFloat(p.price), description: p.description, category: p.category, image: p.image || 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e', stock: parseInt(p.stock) };
    PRODUCTS.push(newP);
    res.status(201).json(newP);
});

app.put('/api/products/:id', checkAdmin, (req, res) => {
    const idx = PRODUCTS.findIndex(p => p.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Target product missing.' });
    PRODUCTS[idx] = { ...PRODUCTS[idx], ...req.body, price: parseFloat(req.body.price), stock: parseInt(req.body.stock) };
    res.json(PRODUCTS[idx]);
});

app.delete('/api/products/:id', checkAdmin, (req, res) => {
    PRODUCTS = PRODUCTS.filter(p => p.id !== req.params.id);
    res.json({ success: true });
});

// --- GATEWAY CHECKOUT TRANSACTION ---
app.post('/api/checkout', checkAuth, (req, res) => {
    const { items, paymentMethod } = req.body;
    let total = 0;
    
    for (let item of items) {
        const storeItem = PRODUCTS.find(p => p.id === item.id);
        if (!storeItem || storeItem.stock < item.quantity) {
            return res.status(400).json({ error: `Inventory stockouts for product item reference code: ${item.title}` });
        }
        total += storeItem.price * item.quantity;
    }

    // Process transactions and execute core decrement arrays
    items.forEach(item => {
        const storeItem = PRODUCTS.find(p => p.id === item.id);
        storeItem.stock -= item.quantity;
    });

    const orderRecord = { id: 'ORD-' + Date.now(), user: req.user.email, items, total, date: new Date(), payment: 'CAPTURED_SUCCESS_MOCK_GATEWAY' };
    ORDERS.push(orderRecord);
    res.status(201).json({ success: true, order: orderRecord });
});

app.get('/api/orders', checkAdmin, (req, res) => res.json(ORDERS));

// SPA layout system configuration
app.use((req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, () => console.log(`E-commerce transactional host running on port: ${PORT}`));