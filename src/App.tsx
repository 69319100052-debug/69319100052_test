import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  ArrowLeftRight,
  BarChart3,
  Boxes,
  History,
  LogOut,
  Menu,
  Package,
  QrCode,
  Users,
  X,
} from 'lucide-react';
import { auth } from './firebase';
import {
  createProductWithInitialStock,
  deleteProductById,
  ensureUserProfileAndWarehouse,
  recordStockMovement,
  seedSampleWarehouseData,
  subscribeProducts,
  subscribeTransactions,
  updateProductDetails,
} from './services/inventoryService';
import {
  DEFAULT_WAREHOUSE_ID,
  Product,
  ProductFormInput,
  StockMovementInput,
  StockTransaction,
  TransactionType,
  UserProfile,
  Warehouse,
} from './types/inventory';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { AnalyticsDashboardView } from './components/AnalyticsDashboardView';
import { InventoryTableView } from './components/InventoryTableView';
import { TransactionsView } from './components/TransactionsView';
import { StaffManagementView } from './components/StaffManagementView';
import { ScannerModal } from './components/ScannerModal';
import { ProductFormModal } from './components/ProductFormModal';
import { StockMovementModal } from './components/StockMovementModal';
import { QrLabelModal } from './components/QrLabelModal';

type NavTab = 'dashboard' | 'inventory' | 'transactions' | 'staff';

function InventoryWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [warehouse, setWarehouse] = useState<Warehouse | null>(null);
  const [initError, setInitError] = useState<string | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [transactions, setTransactions] = useState<StockTransaction[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [listenerError, setListenerError] = useState<Error | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Modals State
  const [scannerOpen, setScannerOpen] = useState(false);
  const [productFormOpen, setProductFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [prefilledBarcode, setPrefilledBarcode] = useState<string | undefined>(undefined);
  const [movementModalOpen, setMovementModalOpen] = useState(false);
  const [movementProduct, setMovementProduct] = useState<Product | null>(null);
  const [movementType, setMovementType] = useState<TransactionType>('IN');
  const [qrLabelProduct, setQrLabelProduct] = useState<Product | null>(null);

  if (listenerError) {
    throw listenerError;
  }

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setInitError(null);
      if (!user) {
        setProfile(null);
        setWarehouse(null);
        setProducts([]);
        setTransactions([]);
        setAuthReady(true);
        setDataLoading(false);
        return;
      }

      try {
        const res = await ensureUserProfileAndWarehouse(user);
        setProfile(res.profile);
        setWarehouse(res.warehouse);
      } catch (err) {
        setInitError(
          err instanceof Error
            ? err.message
            : 'ไม่สามารถเตรียมข้อมูลผู้ใช้งานและคลังสินค้าได้'
        );
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || !firebaseUser || !profile || profile.status !== 'active') {
      return;
    }

    setDataLoading(true);
    let productsLoaded = false;
    let txsLoaded = false;

    const unsubProducts = subscribeProducts(
      DEFAULT_WAREHOUSE_ID,
      (items) => {
        setProducts(items);
        productsLoaded = true;
        if (txsLoaded) setDataLoading(false);
      },
      (err) => setListenerError(err)
    );

    const unsubTransactions = subscribeTransactions(
      DEFAULT_WAREHOUSE_ID,
      (items) => {
        setTransactions(items);
        txsLoaded = true;
        if (productsLoaded) setDataLoading(false);
      },
      (err) => setListenerError(err)
    );

    // Ensure loading clears even if one stream resolves first
    const safetyTimer = setTimeout(() => setDataLoading(false), 1200);

    return () => {
      clearTimeout(safetyTimer);
      unsubProducts();
      unsubTransactions();
    };
  }, [authReady, firebaseUser, profile]);

  const handleOpenAddProduct = (barcode?: string) => {
    setEditingProduct(null);
    setPrefilledBarcode(barcode);
    setProductFormOpen(true);
  };

  const handleOpenEditProduct = (product: Product) => {
    setEditingProduct(product);
    setPrefilledBarcode(undefined);
    setProductFormOpen(true);
  };

  const handleSaveProduct = async (formInput: ProductFormInput) => {
    if (!profile) return;
    if (editingProduct) {
      await updateProductDetails(
        DEFAULT_WAREHOUSE_ID,
        editingProduct,
        formInput,
        profile
      );
      showToast(`อัปเดตสินค้า "${formInput.name}" แล้ว`);
    } else {
      await createProductWithInitialStock(
        DEFAULT_WAREHOUSE_ID,
        formInput,
        profile
      );
      showToast(`เพิ่มสินค้า "${formInput.name}" เข้าคลังแล้ว`);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    await deleteProductById(DEFAULT_WAREHOUSE_ID, product.id);
    showToast(`ลบสินค้า "${product.name}" แล้ว`);
  };

  const handleOpenMovement = (product: Product | null, type: TransactionType) => {
    setMovementProduct(product);
    setMovementType(type);
    setMovementModalOpen(true);
  };

  const handleSubmitMovement = async (input: StockMovementInput) => {
    if (!profile) return;
    const res = await recordStockMovement(DEFAULT_WAREHOUSE_ID, input, profile);
    showToast(
      `บันทึกสต็อกเรียบร้อย (${res.previousQty} → ${res.newQty})`
    );
  };

  const handleSeedSample = async () => {
    if (!profile) return;
    await seedSampleWarehouseData(DEFAULT_WAREHOUSE_ID, profile);
    showToast('โหลดข้อมูลสินค้าและประวัติ 4 เดือนตัวอย่างเรียบร้อยแล้ว');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center mx-auto">
            <Boxes className="w-5 h-5" />
          </div>
          <p className="text-sm text-slate-600">กำลังเชื่อมต่อระบบคลังสินค้า...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <LoginView />;
  }

  if (initError) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-slate-900 mb-2">
            ไม่สามารถเข้าสู่คลังสินค้าได้
          </h2>
          <p className="text-xs font-mono text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3 mb-4 break-words">
            {initError}
          </p>
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg cursor-pointer"
          >
            ออกจากระบบ
          </button>
        </div>
      </div>
    );
  }

  if (profile && profile.status === 'suspended') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 text-center">
          <h2 className="text-base font-semibold text-slate-900 mb-2">
            บัญชีของคุณถูกระงับสิทธิ์ชั่วคราว
          </h2>
          <p className="text-sm text-slate-600 mb-5">
            กรุณาติดต่อผู้ดูแลคลังสินค้าเพื่อเปิดสิทธิ์การใช้งานอีกครั้ง
          </p>
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg cursor-pointer"
          >
            ออกจากระบบ
          </button>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: NavTab; label: string; icon: typeof BarChart3 }> = [
    { id: 'dashboard', label: 'ภาพรวมและกราฟรายเดือน', icon: BarChart3 },
    { id: 'inventory', label: 'คลังสินค้าและสต็อก', icon: Package },
    { id: 'transactions', label: 'ประวัติรับเข้า-เบิกจ่าย', icon: History },
    { id: 'staff', label: 'ผู้ใช้งานและคลัง', icon: Users },
  ];

  const currentTabTitle =
    navItems.find((n) => n.id === activeTab)?.label || 'StockPulse WMS';

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 no-print">
        <div className="h-16 px-5 border-b border-slate-200 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
            <Boxes className="w-4 h-4" />
          </div>
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            StockPulse WMS
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          {profile && (
            <div className="flex items-center gap-2.5">
              {profile.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full border border-slate-200 object-cover shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-xs font-semibold shrink-0">
                  {profile.displayName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-900 truncate">
                  {profile.displayName}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  {profile.role === 'admin' ? 'ผู้ดูแลระบบ' : 'พนักงานคลัง'} · ออนไลน์
                </p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            ออกจากระบบ
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden bg-slate-900/50 flex no-print">
          <div className="w-64 bg-white h-full flex flex-col border-r border-slate-200">
            <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
              <span className="text-base font-bold text-slate-900">
                StockPulse WMS
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => void signOut(auth)}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                ออกจากระบบ
              </button>
            </div>
          </div>
          <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100"
              aria-label="เปิดเมนู"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
                {currentTabTitle}
              </h1>
              <p className="text-[11px] text-slate-500 truncate hidden sm:block">
                {warehouse?.name || 'คลังสินค้ากลาง'} · ซิงค์ข้อมูลแบบ Real-time
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <QrCode className="w-4 h-4 text-sky-700" />
              <span className="hidden sm:inline">สแกน Barcode/QR</span>
              <span className="sm:hidden">สแกน</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenMovement(products[0] || null, 'IN')}
              disabled={products.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeftRight className="w-4 h-4" />
              รับเข้า / เบิกจ่าย
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {toastMsg && (
            <div className="mb-4 px-4 py-2.5 rounded-lg bg-slate-900 text-white text-xs font-medium flex items-center justify-between no-print">
              <span>{toastMsg}</span>
              <button
                type="button"
                onClick={() => setToastMsg(null)}
                className="text-slate-300 hover:text-white ml-4 cursor-pointer"
              >
                ปิด
              </button>
            </div>
          )}

          {activeTab === 'dashboard' && (
            <AnalyticsDashboardView
              products={products}
              transactions={transactions}
              loading={dataLoading}
              onOpenScanner={() => setScannerOpen(true)}
              onAddProduct={() => handleOpenAddProduct()}
              onOpenMovement={handleOpenMovement}
              onNavigateInventory={() => setActiveTab('inventory')}
              onSeedSampleData={handleSeedSample}
            />
          )}

          {activeTab === 'inventory' && profile && (
            <InventoryTableView
              products={products}
              loading={dataLoading}
              currentUser={profile}
              onAddProduct={() => handleOpenAddProduct()}
              onEditProduct={handleOpenEditProduct}
              onDeleteProduct={handleDeleteProduct}
              onOpenMovement={handleOpenMovement}
              onOpenScanner={() => setScannerOpen(true)}
              onShowQrLabel={(prod) => setQrLabelProduct(prod)}
              onSeedSampleData={handleSeedSample}
            />
          )}

          {activeTab === 'transactions' && (
            <TransactionsView
              transactions={transactions}
              loading={dataLoading}
            />
          )}

          {activeTab === 'staff' && profile && (
            <StaffManagementView
              currentUser={profile}
              warehouse={warehouse}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <ScannerModal
        isOpen={scannerOpen}
        products={products}
        onClose={() => setScannerOpen(false)}
        onQuickMovement={(product, type) => {
          setScannerOpen(false);
          handleOpenMovement(product, type);
        }}
        onCreateWithBarcode={(barcode) => {
          setScannerOpen(false);
          handleOpenAddProduct(barcode);
        }}
      />

      <ProductFormModal
        isOpen={productFormOpen}
        editingProduct={editingProduct}
        prefilledBarcode={prefilledBarcode}
        onClose={() => setProductFormOpen(false)}
        onSubmit={handleSaveProduct}
      />

      <StockMovementModal
        isOpen={movementModalOpen}
        products={products}
        initialProduct={movementProduct}
        initialType={movementType}
        onClose={() => setMovementModalOpen(false)}
        onSubmit={handleSubmitMovement}
      />

      <QrLabelModal
        product={qrLabelProduct}
        onClose={() => setQrLabelProduct(null)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <InventoryWorkspace />
    </ErrorBoundary>
  );
}
