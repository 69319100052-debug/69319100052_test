import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  DEFAULT_WAREHOUSE_ID,
  generateValidId,
  getCurrentMonthKey,
  Product,
  ProductFormInput,
  sanitizeSku,
  sanitizeString,
  SCHEMA_LIMITS,
  StockMovementInput,
  StockTransaction,
  UserProfile,
  UserRole,
  UserStatus,
  Warehouse,
} from '../types/inventory';

export async function ensureUserProfileAndWarehouse(
  firebaseUser: User
): Promise<{ profile: UserProfile; warehouse: Warehouse }> {
  const uid = firebaseUser.uid;
  const userRef = doc(db, 'users', uid);

  let profile: UserProfile;
  try {
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      const isBootAdmin =
        firebaseUser.emailVerified &&
        firebaseUser.email === BOOTSTRAPPED_ADMIN_EMAIL;
      const newProfilePayload = {
        uid,
        email: sanitizeString(firebaseUser.email || 'staff@example.com', 200),
        displayName: sanitizeString(
          firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'พนักงานคลังสินค้า',
          SCHEMA_LIMITS.displayName
        ),
        photoURL: sanitizeString(firebaseUser.photoURL || '', 500),
        role: (isBootAdmin ? 'admin' : 'staff') as UserRole,
        status: 'active' as UserStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(userRef, newProfilePayload);
      const createdSnap = await getDoc(userRef);
      profile = createdSnap.data() as UserProfile;
    } else {
      profile = userSnap.data() as UserProfile;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  const warehouseRef = doc(db, 'warehouses', DEFAULT_WAREHOUSE_ID);
  let warehouse: Warehouse;
  try {
    const whSnap = await getDoc(warehouseRef);
    if (!whSnap.exists()) {
      const whPayload = {
        id: DEFAULT_WAREHOUSE_ID,
        name: 'คลังสินค้ากลาง (Main Warehouse)',
        code: 'WH-01',
        location: 'ศูนย์กระจายสินค้าหลัก กรุงเทพฯ',
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(warehouseRef, whPayload);
      const createdWhSnap = await getDoc(warehouseRef);
      warehouse = createdWhSnap.data() as Warehouse;
    } else {
      warehouse = whSnap.data() as Warehouse;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `warehouses/${DEFAULT_WAREHOUSE_ID}`);
  }

  return { profile, warehouse };
}

export function subscribeProducts(
  warehouseId: string,
  onData: (products: Product[]) => void,
  onError: (err: Error) => void
) {
  const path = `warehouses/${warehouseId}/products`;
  const q = query(
    collection(db, 'warehouses', warehouseId, 'products'),
    where('warehouseId', '==', warehouseId),
    limit(250)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as Product);
      items.sort((a, b) => {
        const tA = a.updatedAt?.toMillis?.() ?? 0;
        const tB = b.updatedAt?.toMillis?.() ?? 0;
        return tB - tA;
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeTransactions(
  warehouseId: string,
  onData: (transactions: StockTransaction[]) => void,
  onError: (err: Error) => void
) {
  const path = `warehouses/${warehouseId}/transactions`;
  const q = query(
    collection(db, 'warehouses', warehouseId, 'transactions'),
    where('warehouseId', '==', warehouseId),
    limit(500)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as StockTransaction);
      items.sort((a, b) => {
        const tA = a.createdAt?.toMillis?.() ?? 0;
        const tB = b.createdAt?.toMillis?.() ?? 0;
        return tB - tA;
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function listAllStaff(currentUserRole: UserRole): Promise<UserProfile[]> {
  if (currentUserRole !== 'admin') return [];
  const path = 'users';
  try {
    const q = query(collection(db, 'users'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateStaffRoleOrStatus(
  targetUid: string,
  updates: { role?: UserRole; status?: UserStatus }
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createProductWithInitialStock(
  warehouseId: string,
  input: ProductFormInput,
  actor: UserProfile
): Promise<string> {
  const productId = generateValidId('prod');
  const productPath = `warehouses/${warehouseId}/products/${productId}`;
  const productRef = doc(db, 'warehouses', warehouseId, 'products', productId);

  const qty = Math.max(0, Number(input.quantity) || 0);
  const minStock = Math.max(0, Number(input.minStock) || 0);
  const costPrice = Math.max(0, Number(input.costPrice) || 0);
  const sellPrice = Math.max(0, Number(input.sellPrice) || 0);
  const sku = sanitizeSku(input.sku);
  const barcode = sanitizeString(input.barcode || sku, SCHEMA_LIMITS.barcode);
  const name = sanitizeString(input.name, SCHEMA_LIMITS.name);
  const category = sanitizeString(input.category || 'ทั่วไป', SCHEMA_LIMITS.category);
  const unit = sanitizeString(input.unit || 'ชิ้น', SCHEMA_LIMITS.unit);
  const actorName = sanitizeString(actor.displayName, SCHEMA_LIMITS.displayName);

  try {
    const batch = writeBatch(db);
    batch.set(productRef, {
      id: productId,
      warehouseId,
      sku,
      barcode,
      name,
      category,
      unit,
      quantity: qty,
      minStock,
      costPrice,
      sellPrice,
      locationBin: sanitizeString(input.locationBin || 'A-01', SCHEMA_LIMITS.locationBin),
      description: sanitizeString(input.description || '', SCHEMA_LIMITS.description),
      createdByUid: actor.uid,
      updatedByUid: actor.uid,
      updatedByName: actorName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (qty > 0) {
      const txId = generateValidId('tx');
      const txRef = doc(db, 'warehouses', warehouseId, 'transactions', txId);
      batch.set(txRef, {
        id: txId,
        warehouseId,
        productId,
        productSku: sku,
        productName: name,
        barcode,
        category,
        type: 'IN',
        quantity: qty,
        previousQty: 0,
        newQty: qty,
        unitPrice: costPrice,
        totalValue: Number((qty * costPrice).toFixed(2)),
        referenceNo: 'INIT-STOCK',
        note: 'ยอดตั้งต้นเพิ่มสินค้าใหม่เข้าคลัง',
        monthKey: getCurrentMonthKey(),
        performedByUid: actor.uid,
        performedByName: actorName,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return productId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, productPath);
  }
}

export async function updateProductDetails(
  warehouseId: string,
  existingProduct: Product,
  input: ProductFormInput,
  actor: UserProfile
): Promise<void> {
  const productPath = `warehouses/${warehouseId}/products/${existingProduct.id}`;
  const productRef = doc(db, 'warehouses', warehouseId, 'products', existingProduct.id);

  const newQty = Math.max(0, Number(input.quantity) || 0);
  const minStock = Math.max(0, Number(input.minStock) || 0);
  const costPrice = Math.max(0, Number(input.costPrice) || 0);
  const sellPrice = Math.max(0, Number(input.sellPrice) || 0);
  const sku = sanitizeSku(input.sku);
  const barcode = sanitizeString(input.barcode || sku, SCHEMA_LIMITS.barcode);
  const name = sanitizeString(input.name, SCHEMA_LIMITS.name);
  const category = sanitizeString(input.category || 'ทั่วไป', SCHEMA_LIMITS.category);
  const unit = sanitizeString(input.unit || 'ชิ้น', SCHEMA_LIMITS.unit);
  const actorName = sanitizeString(actor.displayName, SCHEMA_LIMITS.displayName);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(productRef);
      if (!snap.exists()) {
        throw new Error('ไม่พบข้อมูลสินค้าในระบบ');
      }
      const current = snap.data() as Product;
      const qtyChanged = newQty !== current.quantity;

      tx.update(productRef, {
        sku,
        barcode,
        name,
        category,
        unit,
        quantity: newQty,
        minStock,
        costPrice,
        sellPrice,
        locationBin: sanitizeString(input.locationBin || '', SCHEMA_LIMITS.locationBin),
        description: sanitizeString(input.description || '', SCHEMA_LIMITS.description),
        updatedByUid: actor.uid,
        updatedByName: actorName,
        updatedAt: serverTimestamp(),
      });

      if (qtyChanged) {
        const txId = generateValidId('tx');
        const txRef = doc(db, 'warehouses', warehouseId, 'transactions', txId);
        const diff = Math.abs(newQty - current.quantity);
        tx.set(txRef, {
          id: txId,
          warehouseId,
          productId: existingProduct.id,
          productSku: sku,
          productName: name,
          barcode,
          category,
          type: 'ADJUST',
          quantity: diff,
          previousQty: current.quantity,
          newQty,
          unitPrice: costPrice,
          totalValue: Number((diff * costPrice).toFixed(2)),
          referenceNo: 'MANUAL-ADJ',
          note: `ปรับปรุงยอดสต็อกจากการแก้ไขสินค้า (${current.quantity} → ${newQty})`,
          monthKey: getCurrentMonthKey(),
          performedByUid: actor.uid,
          performedByName: actorName,
          createdAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, productPath);
  }
}

export async function deleteProductById(
  warehouseId: string,
  productId: string
): Promise<void> {
  const path = `warehouses/${warehouseId}/products/${productId}`;
  try {
    await deleteDoc(doc(db, 'warehouses', warehouseId, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recordStockMovement(
  warehouseId: string,
  input: StockMovementInput,
  actor: UserProfile
): Promise<{ previousQty: number; newQty: number }> {
  const qtyDelta = Math.max(0, Number(input.quantity) || 0);
  if (qtyDelta <= 0 && input.type !== 'ADJUST') {
    throw new Error('กรุณาระบุจำนวนสินค้ามากกว่า 0');
  }

  const productRef = doc(db, 'warehouses', warehouseId, 'products', input.productId);
  const txId = generateValidId('tx');
  const txRef = doc(db, 'warehouses', warehouseId, 'transactions', txId);
  const actorName = sanitizeString(actor.displayName, SCHEMA_LIMITS.displayName);
  const monthKey =
    input.monthKey && /^[0-9]{4}-[0-9]{2}$/.test(input.monthKey)
      ? input.monthKey
      : getCurrentMonthKey();

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(productRef);
      if (!snap.exists()) {
        throw new Error('ไม่พบสินค้าที่ต้องการทำรายการ');
      }
      const product = snap.data() as Product;
      const previousQty = product.quantity;
      let newQty = previousQty;
      let movementQty = qtyDelta;

      if (input.type === 'IN') {
        newQty = previousQty + qtyDelta;
      } else if (input.type === 'OUT') {
        if (qtyDelta > previousQty) {
          throw new Error(
            `จำนวนคงเหลือไม่เพียงพอ (คงเหลือ ${previousQty} ${product.unit})`
          );
        }
        newQty = previousQty - qtyDelta;
      } else {
        // ADJUST sets the exact new stock count
        newQty = qtyDelta;
        movementQty = Math.abs(newQty - previousQty);
      }

      const unitPrice =
        input.type === 'OUT' ? product.sellPrice : product.costPrice;

      tx.update(productRef, {
        quantity: newQty,
        updatedByUid: actor.uid,
        updatedByName: actorName,
        updatedAt: serverTimestamp(),
      });

      tx.set(txRef, {
        id: txId,
        warehouseId,
        productId: product.id,
        productSku: product.sku,
        productName: product.name,
        barcode: product.barcode,
        category: product.category,
        type: input.type,
        quantity: movementQty,
        previousQty,
        newQty,
        unitPrice,
        totalValue: Number((movementQty * unitPrice).toFixed(2)),
        referenceNo: sanitizeString(
          input.referenceNo || `${input.type}-${Date.now().toString().slice(-6)}`,
          SCHEMA_LIMITS.referenceNo
        ),
        note: sanitizeString(input.note || '', SCHEMA_LIMITS.note),
        monthKey,
        performedByUid: actor.uid,
        performedByName: actorName,
        createdAt: serverTimestamp(),
      });

      return { previousQty, newQty };
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('จำนวนคงเหลือไม่เพียงพอ') ||
        error.message.includes('ไม่พบสินค้า') ||
        error.message.includes('กรุณาระบุจำนวน'))
    ) {
      throw error;
    }
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `warehouses/${warehouseId}/transactions/${txId}`
    );
  }
}

export async function seedSampleWarehouseData(
  warehouseId: string,
  actor: UserProfile
): Promise<void> {
  const actorName = sanitizeString(actor.displayName, SCHEMA_LIMITS.displayName);
  const now = new Date();
  const months: string[] = [];
  for (let i = 3; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(getCurrentMonthKey(d));
  }

  const sampleProducts: Array<ProductFormInput & { seedMovements: Array<{ monthIdx: number; type: 'IN' | 'OUT'; qty: number; ref: string; note: string }> }> = [
    {
      sku: 'ELC-1001',
      barcode: '8851234560011',
      name: 'เครื่องสแกนบาร์โค้ดไร้สาย 2D Pro',
      category: 'อุปกรณ์คลังสินค้า',
      unit: 'เครื่อง',
      quantity: 28,
      minStock: 10,
      costPrice: 1850,
      sellPrice: 2690,
      locationBin: 'A-01-L1',
      description: 'รองรับการสแกน Barcode 1D และ QR Code ความเร็วสูง เชื่อมต่อ Bluetooth/USB',
      seedMovements: [
        { monthIdx: 0, type: 'IN', qty: 30, ref: 'PO-2609-01', note: 'รับสินค้าล็อตหลักเข้าคลัง' },
        { monthIdx: 1, type: 'OUT', qty: 8, ref: 'SO-2610-14', note: 'เบิกจ่ายสาขากรุงเทพฯ' },
        { monthIdx: 2, type: 'IN', qty: 15, ref: 'PO-2611-08', note: 'เติมสต็อกประจำเดือน' },
        { monthIdx: 3, type: 'OUT', qty: 9, ref: 'SO-2612-03', note: 'จัดส่งลูกค้าองค์กร' },
      ],
    },
    {
      sku: 'PCK-2004',
      barcode: '8851234560028',
      name: 'กล่องลูกฟูก 5 ชั้น ขนาด M (40x30x25 cm)',
      category: 'บรรจุภัณฑ์',
      unit: 'ใบ',
      quantity: 420,
      minStock: 150,
      costPrice: 18,
      sellPrice: 28,
      locationBin: 'B-03-L2',
      description: 'กล่องพัสดุแข็งแรงพิเศษสำหรับแพ็คสินค้าอิเล็กทรอนิกส์',
      seedMovements: [
        { monthIdx: 0, type: 'IN', qty: 500, ref: 'PO-2609-04', note: 'รับเข้าแพ็คเกจจิ้ง' },
        { monthIdx: 1, type: 'OUT', qty: 180, ref: 'PK-2610-21', note: 'เบิกใช้ฝ่ายแพ็คสินค้า' },
        { monthIdx: 2, type: 'IN', qty: 300, ref: 'PO-2611-12', note: 'สั่งซื้อเพิ่มเติม' },
        { monthIdx: 3, type: 'OUT', qty: 200, ref: 'PK-2612-05', note: 'เบิกใช้ช่วงแคมเปญปลายปี' },
      ],
    },
    {
      sku: 'LBL-3012',
      barcode: '8851234560035',
      name: 'สติกเกอร์ความร้อน Thermal Label 100x150mm (500 ดวง)',
      category: 'วัสดุสิ้นเปลือง',
      unit: 'ม้วน',
      quantity: 12,
      minStock: 20,
      costPrice: 95,
      sellPrice: 145,
      locationBin: 'B-01-L1',
      description: 'กระดาษสติกเกอร์พิมพ์ใบปะหน้าพัสดุ กันน้ำ ไม่ต้องใช้หมึก',
      seedMovements: [
        { monthIdx: 1, type: 'IN', qty: 40, ref: 'PO-2610-03', note: 'รับเข้าม้วนสติกเกอร์' },
        { monthIdx: 2, type: 'OUT', qty: 18, ref: 'PK-2611-09', note: 'เบิกใช้งานจุดแพ็ค 1-4' },
        { monthIdx: 3, type: 'OUT', qty: 10, ref: 'PK-2612-02', note: 'เบิกใช้งานรายวัน' },
      ],
    },
    {
      sku: 'PRT-4008',
      barcode: '8851234560042',
      name: 'เครื่องพิมพ์ใบปะหน้า Thermal Printer USB/LAN',
      category: 'อุปกรณ์คลังสินค้า',
      unit: 'เครื่อง',
      quantity: 0,
      minStock: 5,
      costPrice: 2400,
      sellPrice: 3490,
      locationBin: 'A-02-L3',
      description: 'เครื่องพิมพ์ความร้อนความละเอียด 203 DPI รองรับกระดาษกว้างสูงสุด 108mm',
      seedMovements: [
        { monthIdx: 0, type: 'IN', qty: 12, ref: 'PO-2609-10', note: 'รับสินค้าเข้าคลัง' },
        { monthIdx: 2, type: 'OUT', qty: 12, ref: 'SO-2611-19', note: 'เบิกจ่ายครบทั้งหมด รอสั่งซื้อเพิ่ม' },
      ],
    },
    {
      sku: 'SAF-5015',
      barcode: '8851234560059',
      name: 'ถุงมือผ้าเคลือบยางกันลื่น สำหรับงานยกของ',
      category: 'อุปกรณ์ความปลอดภัย',
      unit: 'คู่',
      quantity: 85,
      minStock: 30,
      costPrice: 32,
      sellPrice: 55,
      locationBin: 'C-01-L1',
      description: 'ถุงมือเซฟตี้ระบายอากาศดี ยึดเกาะกล่องสินค้าได้มั่นคง',
      seedMovements: [
        { monthIdx: 1, type: 'IN', qty: 120, ref: 'PO-2610-15', note: 'รับเข้าอุปกรณ์เซฟตี้' },
        { monthIdx: 3, type: 'OUT', qty: 35, ref: 'HR-2612-01', note: 'เบิกแจกพนักงานกะเช้า' },
      ],
    },
    {
      sku: 'STR-6020',
      barcode: '8851234560066',
      name: 'ฟิล์มยืดพันพาเลท Stretch Film 50cm x 300m',
      category: 'บรรจุภัณฑ์',
      unit: 'ม้วน',
      quantity: 24,
      minStock: 15,
      costPrice: 210,
      sellPrice: 295,
      locationBin: 'D-01-L1',
      description: 'ฟิล์มยืดใสความหนา 17 ไมครอน ยืดหยุ่นสูงสำหรับรัดพาเลทสินค้า',
      seedMovements: [
        { monthIdx: 0, type: 'IN', qty: 40, ref: 'PO-2609-19', note: 'รับเข้าฟิล์มพันพาเลท' },
        { monthIdx: 2, type: 'OUT', qty: 16, ref: 'WH-2611-22', note: 'เบิกใช้แผนกจัดส่ง' },
      ],
    },
  ];

  try {
    // Prepare product IDs and initial documents
    const prepared = sampleProducts.map((item) => ({
      ...item,
      productId: generateValidId('prod'),
      runningQty: 0,
      created: false,
    }));

    // Commit month by month so getAfter(product).quantity matches every transaction's newQty in that batch
    for (let mIdx = 0; mIdx < months.length; mIdx++) {
      const batch = writeBatch(db);
      let opsInBatch = 0;

      for (const item of prepared) {
        const mv = item.seedMovements.find((m) => m.monthIdx === mIdx);
        const productRef = doc(db, 'warehouses', warehouseId, 'products', item.productId);

        if (!mv && !item.created && mIdx === 0) {
          // Ensure product exists from month 0 if it has no month 0 movement
          item.created = true;
          batch.set(productRef, {
            id: item.productId,
            warehouseId,
            sku: item.sku,
            barcode: item.barcode,
            name: item.name,
            category: item.category,
            unit: item.unit,
            quantity: 0,
            minStock: item.minStock,
            costPrice: item.costPrice,
            sellPrice: item.sellPrice,
            locationBin: item.locationBin,
            description: item.description,
            createdByUid: actor.uid,
            updatedByUid: actor.uid,
            updatedByName: actorName,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          opsInBatch++;
          continue;
        }

        if (!mv) continue;

        const prev = item.runningQty;
        const next = mv.type === 'IN' ? prev + mv.qty : Math.max(0, prev - mv.qty);
        item.runningQty = next;

        if (!item.created) {
          item.created = true;
          batch.set(productRef, {
            id: item.productId,
            warehouseId,
            sku: item.sku,
            barcode: item.barcode,
            name: item.name,
            category: item.category,
            unit: item.unit,
            quantity: next,
            minStock: item.minStock,
            costPrice: item.costPrice,
            sellPrice: item.sellPrice,
            locationBin: item.locationBin,
            description: item.description,
            createdByUid: actor.uid,
            updatedByUid: actor.uid,
            updatedByName: actorName,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.update(productRef, {
            quantity: next,
            updatedByUid: actor.uid,
            updatedByName: actorName,
            updatedAt: serverTimestamp(),
          });
        }

        const txId = generateValidId('tx');
        const txRef = doc(db, 'warehouses', warehouseId, 'transactions', txId);
        const unitPrice = mv.type === 'OUT' ? item.sellPrice : item.costPrice;

        batch.set(txRef, {
          id: txId,
          warehouseId,
          productId: item.productId,
          productSku: item.sku,
          productName: item.name,
          barcode: item.barcode,
          category: item.category,
          type: mv.type,
          quantity: mv.qty,
          previousQty: prev,
          newQty: next,
          unitPrice,
          totalValue: Number((mv.qty * unitPrice).toFixed(2)),
          referenceNo: mv.ref,
          note: mv.note,
          monthKey: months[mIdx] || getCurrentMonthKey(),
          performedByUid: actor.uid,
          performedByName: actorName,
          createdAt: serverTimestamp(),
        });
        opsInBatch += 2;
      }

      if (opsInBatch > 0) {
        await batch.commit();
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `warehouses/${warehouseId}/products`);
  }
}
