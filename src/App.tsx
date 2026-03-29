/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  ShoppingCart, 
  User, 
  Package, 
  CreditCard, 
  Bell, 
  Search, 
  Menu, 
  X, 
  ChevronRight, 
  Star, 
  ArrowRight,
  CheckCircle2,
  Clock,
  ShieldCheck,
  LogOut,
  LogIn
} from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

// Firebase Imports
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  signOut, 
  User as FirebaseUser 
} from "firebase/auth";
import { 
  collection, 
  onSnapshot, 
  addDoc, 
  query, 
  orderBy, 
  Timestamp,
  getDocFromServer,
  doc
} from "firebase/firestore";
import { auth, db, googleProvider } from "./firebase";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Types ---

interface Product {
  id: string;
  name: string;
  price: number;
  stock: number;
  category: string;
  image: string;
  rating: number;
}

interface CartItem extends Product {
  quantity: number;
}

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

// --- Error Handling ---

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// --- Mock Data (Fallback) ---

const MOCK_PRODUCTS: Product[] = [
  { id: "1", name: "Nexus Pro Phone", price: 999, stock: 50, category: "Electronics", image: "https://picsum.photos/seed/phone/800/600", rating: 4.8 },
  { id: "2", name: "Quantum Watch", price: 299, stock: 100, category: "Wearables", image: "https://picsum.photos/seed/watch/800/600", rating: 4.5 },
  { id: "3", name: "Aero Headphones", price: 199, stock: 75, category: "Audio", image: "https://picsum.photos/seed/audio/800/600", rating: 4.7 },
  { id: "4", name: "Lumina Desk Lamp", price: 89, stock: 120, category: "Home", image: "https://picsum.photos/seed/lamp/800/600", rating: 4.2 },
  { id: "5", name: "Zenith Backpack", price: 129, stock: 60, category: "Accessories", image: "https://picsum.photos/seed/bag/800/600", rating: 4.6 },
  { id: "6", name: "Titan Keyboard", price: 159, stock: 40, category: "Computing", image: "https://picsum.photos/seed/keyboard/800/600", rating: 4.9 },
];

// --- Components ---

const Navbar = ({ 
  cartCount, 
  onOpenCart, 
  user, 
  onLogin, 
  onLogout 
}: { 
  cartCount: number, 
  onOpenCart: () => void, 
  user: FirebaseUser | null,
  onLogin: () => void,
  onLogout: () => void
}) => (
  <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-200">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="flex justify-between items-center h-16">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
            <Package className="text-white w-5 h-5" />
          </div>
          <span className="text-xl font-bold tracking-tight text-slate-900">NEXUS</span>
        </div>

        <div className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600">
          <a href="#" className="hover:text-blue-600 transition-colors">Shop</a>
          <a href="#" className="hover:text-blue-600 transition-colors">Categories</a>
          <a href="#" className="hover:text-blue-600 transition-colors">Deals</a>
          <a href="#" className="hover:text-blue-600 transition-colors">Support</a>
        </div>

        <div className="flex items-center gap-4">
          <button className="p-2 text-slate-500 hover:text-blue-600 transition-colors">
            <Search className="w-5 h-5" />
          </button>
          
          {user ? (
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full overflow-hidden border border-slate-200">
                <img src={user.photoURL || ""} alt={user.displayName || ""} className="w-full h-full object-cover" />
              </div>
              <button 
                onClick={onLogout}
                className="p-2 text-slate-500 hover:text-red-600 transition-colors"
                title="Logout"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          ) : (
            <button 
              onClick={onLogin}
              className="p-2 text-slate-500 hover:text-blue-600 transition-colors"
              title="Login"
            >
              <LogIn className="w-5 h-5" />
            </button>
          )}

          <button 
            onClick={onOpenCart}
            className="relative p-2 text-slate-500 hover:text-blue-600 transition-colors"
          >
            <ShoppingCart className="w-5 h-5" />
            {cartCount > 0 && (
              <span className="absolute top-0 right-0 bg-blue-600 text-white text-[10px] font-bold w-4 h-4 flex items-center justify-center rounded-full">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  </nav>
);

function ProductCard({ product, onAddToCart }: { product: Product, onAddToCart: (p: Product) => void, key?: React.Key }) {
  return (
    <motion.div 
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4 }}
      className="card group overflow-hidden"
    >
      <div className="relative aspect-square overflow-hidden bg-slate-100">
        <img 
          src={product.image} 
          alt={product.name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
        />
        <div className="absolute top-2 right-2 bg-white/90 backdrop-blur px-2 py-1 rounded-full flex items-center gap-1 text-xs font-bold text-slate-700">
          <Star className="w-3 h-3 text-yellow-500 fill-yellow-500" />
          {product.rating}
        </div>
      </div>
      <div className="p-4">
        <div className="text-xs font-semibold text-blue-600 uppercase tracking-wider mb-1">
          {product.category}
        </div>
        <h3 className="text-lg font-bold text-slate-900 mb-1">{product.name}</h3>
        <div className="flex justify-between items-center mt-4">
          <span className="text-xl font-black text-slate-900">${product.price}</span>
          <button 
            onClick={() => onAddToCart(product)}
            className="btn-primary flex items-center gap-2 text-sm"
          >
            <ShoppingCart className="w-4 h-4" />
            Add
          </button>
        </div>
      </div>
    </motion.div>
  );
}

const CartDrawer = ({ 
  isOpen, 
  onClose, 
  items, 
  onRemove, 
  onCheckout 
}: { 
  isOpen: boolean, 
  onClose: () => void, 
  items: CartItem[], 
  onRemove: (id: string) => void,
  onCheckout: () => void
}) => (
  <AnimatePresence>
    {isOpen && (
      <>
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[60]"
        />
        <motion.div 
          initial={{ x: "100%" }}
          animate={{ x: 0 }}
          exit={{ x: "100%" }}
          transition={{ type: "spring", damping: 25, stiffness: 200 }}
          className="fixed right-0 top-0 bottom-0 w-full max-w-md bg-white z-[70] shadow-2xl flex flex-col"
        >
          <div className="p-6 border-b border-slate-100 flex justify-between items-center">
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <ShoppingCart className="w-5 h-5 text-blue-600" />
              Your Cart
            </h2>
            <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-4">
                <ShoppingCart className="w-16 h-16 opacity-20" />
                <p className="text-lg font-medium">Your cart is empty</p>
                <button 
                  onClick={onClose}
                  className="text-blue-600 font-semibold hover:underline"
                >
                  Start shopping
                </button>
              </div>
            ) : (
              items.map((item) => (
                <div key={item.id} className="flex gap-4">
                  <div className="w-20 h-20 rounded-lg overflow-hidden bg-slate-100 flex-shrink-0">
                    <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-bold text-slate-900">{item.name}</h4>
                    <p className="text-sm text-slate-500">Qty: {item.quantity}</p>
                    <div className="flex justify-between items-center mt-2">
                      <span className="font-bold text-slate-900">${item.price * item.quantity}</span>
                      <button 
                        onClick={() => onRemove(item.id)}
                        className="text-xs font-semibold text-red-500 hover:text-red-600"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {items.length > 0 && (
            <div className="p-6 border-t border-slate-100 bg-slate-50">
              <div className="flex justify-between items-center mb-4">
                <span className="text-slate-500 font-medium">Subtotal</span>
                <span className="text-2xl font-black text-slate-900">
                  ${items.reduce((acc, item) => acc + item.price * item.quantity, 0)}
                </span>
              </div>
              <button 
                onClick={onCheckout}
                className="w-full btn-primary py-4 text-lg flex items-center justify-center gap-2"
              >
                Checkout
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          )}
        </motion.div>
      </>
    )}
  </AnimatePresence>
);

const CheckoutStatus = ({ status, onClose }: { status: string, onClose: () => void }) => (
  <motion.div 
    initial={{ opacity: 0, scale: 0.9 }}
    animate={{ opacity: 1, scale: 1 }}
    className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md"
  >
    <div className="bg-white rounded-3xl p-8 max-w-sm w-full text-center shadow-2xl">
      {status === "PROCESSING" ? (
        <div className="space-y-6">
          <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center mx-auto">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
            >
              <Clock className="w-10 h-10 text-blue-600" />
            </motion.div>
          </div>
          <div>
            <h3 className="text-2xl font-bold text-slate-900 mb-2">Processing Order</h3>
            <p className="text-slate-500">Our microservices are coordinating your payment and inventory...</p>
          </div>
          <div className="space-y-3">
            <div className="flex items-center gap-3 text-sm text-slate-600 bg-slate-50 p-3 rounded-xl">
              <CheckCircle2 className="w-4 h-4 text-green-500" />
              <span>Order Service: Validated</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-slate-600 bg-slate-50 p-3 rounded-xl">
              <motion.div animate={{ opacity: [0.4, 1, 0.4] }} transition={{ repeat: Infinity, duration: 1 }}>
                <div className="w-2 h-2 bg-blue-600 rounded-full" />
              </motion.div>
              <span>Payment Service: Authorizing...</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10 text-green-600" />
          </div>
          <div>
            <h3 className="text-2xl font-bold text-slate-900 mb-2">Order Confirmed!</h3>
            <p className="text-slate-500">Your payment was successful and the notification service has sent your receipt.</p>
          </div>
          <button 
            onClick={onClose}
            className="w-full btn-primary py-3"
          >
            Back to Shop
          </button>
        </div>
      )}
    </div>
  </motion.div>
);

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [products, setProducts] = useState<Product[]>(MOCK_PRODUCTS);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [checkoutStatus, setCheckoutStatus] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState("All");

  // --- Firebase Auth ---
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      setIsAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // --- Firestore Connection Test ---
  useEffect(() => {
    async function testConnection() {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error) {
        if(error instanceof Error && error.message.includes('the client is offline')) {
          console.error("Please check your Firebase configuration.");
        }
      }
    }
    testConnection();
  }, []);

  // --- Fetch Products ---
  useEffect(() => {
    const path = 'products';
    const q = query(collection(db, path), orderBy('name'));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      if (snapshot.empty) {
        setProducts(MOCK_PRODUCTS); // Fallback to mock if empty
      } else {
        const productList = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        } as Product));
        setProducts(productList);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    });

    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error("Login failed", error);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Logout failed", error);
    }
  };

  const addToCart = (product: Product) => {
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        return prev.map(item => 
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { ...product, quantity: 1 }];
    });
    setIsCartOpen(true);
  };

  const removeFromCart = (id: string) => {
    setCart(prev => prev.filter(item => item.id !== id));
  };

  const handleCheckout = async () => {
    if (!user) {
      alert("Please login to complete your purchase.");
      handleLogin();
      return;
    }

    setCheckoutStatus("PROCESSING");
    
    const path = 'orders';
    try {
      // 1. Create Order in Firestore
      const orderData = {
        userId: user.uid,
        items: cart.map(item => ({ id: item.id, name: item.name, price: item.price, quantity: item.quantity })),
        total: cart.reduce((acc, item) => acc + item.price * item.quantity, 0),
        status: "PENDING",
        createdAt: Timestamp.now()
      };

      await addDoc(collection(db, path), orderData);

      // 2. Simulate Async Payment Processing (via Gateway)
      const response = await fetch("/api/payments/process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: "order-" + Date.now(), items: cart })
      });
      
      if (response.ok) {
        setTimeout(() => {
          setCheckoutStatus("SUCCESS");
          setCart([]);
        }, 3000);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
      setCheckoutStatus(null);
    }
  };

  const categories = ["All", ...Array.from(new Set(products.map(p => p.category)))];
  const filteredProducts = activeCategory === "All" 
    ? products 
    : products.filter(p => p.category === activeCategory);

  if (!isAuthReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <motion.div 
          animate={{ scale: [1, 1.1, 1] }}
          transition={{ repeat: Infinity, duration: 1 }}
          className="w-12 h-12 bg-blue-600 rounded-2xl"
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar 
        cartCount={cart.reduce((acc, item) => acc + item.quantity, 0)} 
        onOpenCart={() => setIsCartOpen(true)}
        user={user}
        onLogin={handleLogin}
        onLogout={handleLogout}
      />

      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 w-full">
        {/* Hero Section */}
        <section className="mb-16">
          <div className="relative rounded-[2rem] overflow-hidden bg-slate-900 p-8 md:p-16 text-white min-h-[400px] flex flex-col justify-center">
            <div className="absolute inset-0 opacity-40">
              <img 
                src="https://picsum.photos/seed/tech/1920/1080" 
                alt="Hero" 
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-slate-900 via-slate-900/80 to-transparent" />
            </div>
            <div className="relative z-10 max-w-xl">
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="inline-flex items-center gap-2 bg-blue-600/20 text-blue-400 px-3 py-1 rounded-full text-sm font-bold mb-6 border border-blue-600/30"
              >
                <ShieldCheck className="w-4 h-4" />
                Enterprise Microservices Architecture
              </motion.div>
              <motion.h1 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="text-5xl md:text-7xl font-black tracking-tight mb-6 leading-[0.9]"
              >
                THE FUTURE OF <span className="text-blue-500">COMMERCE</span>
              </motion.h1>
              <motion.p 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="text-lg text-slate-400 mb-8 max-w-md"
              >
                Experience a distributed platform built for scale. Real-time events, 
                asynchronous processing, and cloud-native resilience.
              </motion.p>
              <motion.button 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="btn-primary px-8 py-4 text-lg"
              >
                Explore Catalog
              </motion.button>
            </div>
          </div>
        </section>

        {/* Categories */}
        <section className="mb-12">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-3xl font-black text-slate-900">Featured Products</h2>
            <div className="flex gap-2 overflow-x-auto pb-2">
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={cn(
                    "px-4 py-2 rounded-full text-sm font-bold transition-all whitespace-nowrap",
                    activeCategory === cat 
                      ? "bg-slate-900 text-white" 
                      : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            <AnimatePresence mode="popLayout">
              {filteredProducts.map(product => (
                <ProductCard 
                  key={product.id} 
                  product={product} 
                  onAddToCart={addToCart} 
                />
              ))}
            </AnimatePresence>
          </div>
        </section>

        {/* Features Grid */}
        <section className="mt-24 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="p-8 rounded-3xl bg-blue-50 border border-blue-100">
            <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center mb-6">
              <ShieldCheck className="text-white w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-2">Secure Auth</h3>
            <p className="text-slate-600 text-sm">JWT-based authentication with stateless session management across services.</p>
          </div>
          <div className="p-8 rounded-3xl bg-slate-50 border border-slate-200">
            <div className="w-12 h-12 bg-slate-900 rounded-2xl flex items-center justify-center mb-6">
              <Bell className="text-white w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-2">Event Driven</h3>
            <p className="text-slate-600 text-sm">Asynchronous processing for payments and notifications using distributed event logs.</p>
          </div>
          <div className="p-8 rounded-3xl bg-slate-50 border border-slate-200">
            <div className="w-12 h-12 bg-slate-900 rounded-2xl flex items-center justify-center mb-6">
              <CreditCard className="text-white w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-2">State Machine</h3>
            <p className="text-slate-600 text-sm">Robust order lifecycle management ensuring consistency across distributed transactions.</p>
          </div>
        </section>
      </main>

      <footer className="bg-slate-900 text-white py-16 mt-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-12">
            <div className="col-span-2">
              <div className="flex items-center gap-2 mb-6">
                <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                  <Package className="text-white w-5 h-5" />
                </div>
                <span className="text-2xl font-bold tracking-tight">NEXUS</span>
              </div>
              <p className="text-slate-400 max-w-sm mb-8">
                The ultimate e-commerce portfolio project demonstrating 
                modern microservices architecture and cloud-native design patterns.
              </p>
              <div className="flex gap-4">
                <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center hover:bg-blue-600 transition-colors cursor-pointer">
                  <ChevronRight className="w-5 h-5" />
                </div>
                <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center hover:bg-blue-600 transition-colors cursor-pointer">
                  <ChevronRight className="w-5 h-5" />
                </div>
                <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center hover:bg-blue-600 transition-colors cursor-pointer">
                  <ChevronRight className="w-5 h-5" />
                </div>
              </div>
            </div>
            <div>
              <h4 className="font-bold mb-6">Services</h4>
              <ul className="space-y-4 text-slate-400 text-sm">
                <li><a href="#" className="hover:text-white transition-colors">User Service</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Product Service</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Order Service</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Payment Service</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold mb-6">Infrastructure</h4>
              <ul className="space-y-4 text-slate-400 text-sm">
                <li><a href="#" className="hover:text-white transition-colors">API Gateway</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Eureka Discovery</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Kafka Streams</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Redis Cache</a></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-slate-800 mt-16 pt-8 flex flex-col md:row justify-between items-center gap-4 text-slate-500 text-xs">
            <p>© 2026 Nexus Commerce. Built for Java Backend Portfolio Excellence.</p>
            <div className="flex gap-8">
              <a href="#" className="hover:text-white transition-colors">Privacy Policy</a>
              <a href="#" className="hover:text-white transition-colors">Terms of Service</a>
              <a href="#" className="hover:text-white transition-colors">Cookie Settings</a>
            </div>
          </div>
        </div>
      </footer>

      <CartDrawer 
        isOpen={isCartOpen} 
        onClose={() => setIsCartOpen(false)} 
        items={cart}
        onRemove={removeFromCart}
        onCheckout={handleCheckout}
      />

      {checkoutStatus && (
        <CheckoutStatus 
          status={checkoutStatus} 
          onClose={() => setCheckoutStatus(null)} 
        />
      )}
    </div>
  );
}
