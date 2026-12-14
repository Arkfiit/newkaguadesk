import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  buildKampalaHardwareSeed,
  buildSecondDemoBusinessSeed,
  type BusinessWorkspaceData,
} from '../data/seedKampalaHardware.ts';
import type {
  AgentConfig,
  BusinessDocument,
  BusinessProfile,
  BusinessResource,
  Item,
  LedgerTransaction,
  Party,
  ProofLog,
  PublicStorefrontData,
  Quotation,
  ReceiptEmailLog,
  ShopOrder,
  WorkerContact,
} from '../types/kagua.ts';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

function initFirestoreClient() {
  try {
    if (typeof window !== 'undefined') {
      return initializeFirestore(
        app,
        {
          experimentalForceLongPolling: true,
          experimentalLongPollingOptions: { timeoutSeconds: 15 },
          ignoreUndefinedProperties: true,
        },
        firebaseConfig.firestoreDatabaseId,
      );
    }
  } catch {
    // Fallback if Firestore instance was already initialized during module reload
  }
  return getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

export const db = initFirestoreClient();
export const googleAuthProvider = new GoogleAuthProvider();

export const signInWithGoogle = () => signInWithPopup(auth, googleAuthProvider);
export const signInWithEmail = (email: string, password: string) =>
  signInWithEmailAndPassword(auth, email.trim(), password);
export async function signUpWithEmail(
  email: string,
  password: string,
  displayName?: string,
) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (displayName?.trim()) {
    await updateProfile(cred.user, { displayName: displayName.trim() });
  }
  return cred;
}
export const resetPasswordWithEmail = (email: string) =>
  sendPasswordResetEmail(auth, email.trim());
export const logOut = () => signOut(auth);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out as Partial<T>;
}

function stripUndefinedDeep(val: unknown): unknown {
  if (Array.isArray(val)) {
    return val.map((item) => stripUndefinedDeep(item)).filter((item) => item !== undefined);
  }
  if (val && typeof val === 'object' && Object.getPrototypeOf(val) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out;
  }
  return val;
}

function sanitizePendingMutationForFirestore(
  mut?: ProofLog['pendingMutation'],
): Record<string, unknown> | undefined {
  if (!mut) return undefined;
  const cleaned = stripUndefinedDeep({
    ...mut,
    title: mut.title.slice(0, 300),
    lineItems: Array.isArray(mut.lineItems) ? mut.lineItems.slice(0, 20) : undefined,
  }) as Record<string, unknown>;
  return cleaned;
}

function timestampToIso(val: unknown, fallback?: string): string {
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return fallback ?? new Date().toISOString();
}

export function safeMediaUrlForFirestore(url?: string): string | undefined {
  if (!url) return undefined;
  if (url.length <= 450) return url;
  return 'uploaded://receipt-image-verified';
}

const RESOURCES_STORAGE_PREFIX = 'kagua_resources_v1_';

export function getLocalResources(businessId: string): BusinessResource[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${RESOURCES_STORAGE_PREFIX}${businessId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BusinessResource[]) : null;
  } catch {
    return null;
  }
}

export function saveLocalResources(businessId: string, resources: BusinessResource[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${RESOURCES_STORAGE_PREFIX}${businessId}`, JSON.stringify(resources));
  } catch {
    // ignore storage quota errors
  }
}

async function seedSingleBusinessBatch(seed: BusinessWorkspaceData, uid: string, businessId: string) {
  seed.business.id = businessId;
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'businesses', businessId),
    stripUndefined({
      ownerId: uid,
      name: seed.business.name,
      industry: seed.business.industry,
      country: seed.business.country,
      city: seed.business.city,
      defaultCurrency: seed.business.defaultCurrency,
      highValueThreshold: seed.business.highValueThreshold,
      whatsappHandle: seed.business.whatsappHandle,
      telegramHandle: seed.business.telegramHandle,
      shopSlug: seed.business.shopSlug,
      shopHeadline: seed.business.shopHeadline,
      shopDescription: seed.business.shopDescription,
      shopBannerUrl: safeMediaUrlForFirestore(seed.business.shopBannerUrl),
      logoUrl: safeMediaUrlForFirestore(seed.business.logoUrl),
      shopPublished: seed.business.shopPublished ?? true,
      acceptedPayments: seed.business.acceptedPayments,
      paymentInstructions: seed.business.paymentInstructions,
      momoPayInfo: seed.business.momoPayInfo,
      airtelPayInfo: seed.business.airtelPayInfo,
      bankTransferInfo: seed.business.bankTransferInfo,
      deliveryInfo: seed.business.deliveryInfo,
      categoryOrder: seed.business.categoryOrder,
      seeded: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );

  for (const agent of seed.agents) {
    batch.set(
      doc(db, 'businesses', businessId, 'agents', agent.id),
      stripUndefined({
        ownerId: uid,
        name: agent.name,
        role: agent.role,
        channel: agent.channel,
        channelHandle: agent.channelHandle,
        instructions: agent.instructions,
        status: agent.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  }

  for (const worker of seed.workers) {
    batch.set(
      doc(db, 'businesses', businessId, 'workers', worker.id),
      stripUndefined({
        ownerId: uid,
        name: worker.name,
        role: worker.role,
        phone: worker.phone,
        channel: worker.channel,
        channelHandle: worker.channelHandle,
        assignedAgentId: worker.assignedAgentId,
        status: worker.status,
        photoUrl: safeMediaUrlForFirestore(worker.photoUrl),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  }

  for (const mail of seed.receiptEmails) {
    batch.set(
      doc(db, 'businesses', businessId, 'receiptEmails', mail.id),
      stripUndefined({
        ownerId: uid,
        toEmail: mail.toEmail,
        subject: mail.subject,
        bodyText: mail.bodyText,
        amount: mail.amount,
        currency: mail.currency,
        agentName: mail.agentName,
        status: mail.status,
        sentAtIso: mail.sentAtIso,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  }

  for (const item of seed.items) {
    batch.set(
      doc(db, 'businesses', businessId, 'items', item.id),
      stripUndefined({
        ownerId: uid,
        sku: item.sku,
        name: item.name,
        category: item.category,
        unit: item.unit,
        costPrice: item.costPrice,
        sellingPrice: item.sellingPrice,
        stockQty: item.stockQty,
        reorderLevel: item.reorderLevel,
        currency: item.currency,
        description: item.description,
        imageUrl: safeMediaUrlForFirestore(item.imageUrl),
        publishedToShop: item.publishedToShop ?? true,
        featuredInShop: item.featuredInShop ?? false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  }

  for (const party of seed.parties) {
    batch.set(
      doc(db, 'businesses', businessId, 'parties', party.id),
      stripUndefined({
        ownerId: uid,
        type: party.type,
        name: party.name,
        phone: party.phone,
        channelHandle: party.channelHandle,
        balance: party.balance,
        currency: party.currency,
        notes: party.notes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  }

  for (const tx of seed.transactions) {
    batch.set(
      doc(db, 'businesses', businessId, 'transactions', tx.id),
      stripUndefined({
        ownerId: uid,
        kind: tx.kind,
        title: tx.title,
        category: tx.category,
        partyName: tx.partyName,
        itemId: tx.itemId,
        itemName: tx.itemName,
        quantity: tx.quantity,
        unitPrice: tx.unitPrice,
        amount: tx.amount,
        currency: tx.currency,
        paymentMethod: tx.paymentMethod,
        status: tx.status,
        channel: tx.channel,
        agentName: tx.agentName,
        workerName: tx.workerName,
        proofId: tx.proofId,
        occurredAt: tx.occurredAt,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  }

  for (const quote of seed.quotations) {
    batch.set(
      doc(db, 'businesses', businessId, 'quotations', quote.id),
      stripUndefined({
        ownerId: uid,
        quoteNumber: quote.quoteNumber,
        customerName: quote.customerName,
        summary: quote.summary,
        totalAmount: quote.totalAmount,
        currency: quote.currency,
        status: quote.status,
        validUntil: quote.validUntil,
        channel: quote.channel,
        proofId: quote.proofId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  }

  for (const docRec of seed.documents) {
    batch.set(
      doc(db, 'businesses', businessId, 'documents', docRec.id),
      stripUndefined({
        ownerId: uid,
        docType: docRec.docType,
        docNumber: docRec.docNumber,
        customerName: docRec.customerName,
        customerPhone: docRec.customerPhone,
        customerEmail: docRec.customerEmail,
        summary: docRec.summary,
        lineItems: docRec.lineItems,
        subtotal: docRec.subtotal,
        taxRate: docRec.taxRate,
        taxAmount: docRec.taxAmount,
        totalAmount: docRec.totalAmount,
        paidAmount: docRec.paidAmount,
        currency: docRec.currency,
        paymentMethod: docRec.paymentMethod,
        status: docRec.status,
        issueDate: docRec.issueDate,
        dueDate: docRec.dueDate,
        notes: docRec.notes,
        channel: docRec.channel,
        agentName: docRec.agentName,
        linkedTransactionId: docRec.linkedTransactionId,
        proofId: docRec.proofId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  }

  for (const proof of seed.proofLogs) {
    batch.set(
      doc(db, 'businesses', businessId, 'proofLogs', proof.id),
      stripUndefined({
        ownerId: uid,
        channel: proof.channel,
        agentName: proof.agentName,
        workerName: proof.workerName,
        senderName: proof.senderName,
        senderHandle: proof.senderHandle,
        actionType: proof.actionType,
        rawText: proof.rawText,
        voiceTranscript: proof.voiceTranscript,
        mediaUrl: safeMediaUrlForFirestore(proof.mediaUrl),
        mediaType: proof.mediaType,
        extractedSummary: proof.extractedSummary,
        confidence: proof.confidence,
        reviewStatus: proof.reviewStatus,
        reviewReason: proof.reviewReason,
        agentReply: proof.agentReply,
        linkedRecordId: proof.linkedRecordId,
        linkedRecordType: proof.linkedRecordType,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  }

  for (const order of seed.shopOrders) {
    batch.set(
      doc(db, 'businesses', businessId, 'shopOrders', order.id),
      stripUndefined({
        ownerId: uid,
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        deliveryNote: order.deliveryNote,
        items: order.items,
        totalAmount: order.totalAmount,
        currency: order.currency,
        preferredPayment: order.preferredPayment,
        status: order.status,
        channel: order.channel,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  }

  await batch.commit();
  saveLocalResources(businessId, seed.resources);
  await syncPublicStorefrontInFirestore(seed.business, seed.items);
}

export async function loadUserAvatarFromFirestore(uid: string): Promise<string | undefined> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return undefined;
    const data = snap.data();
    return typeof data.avatarUrl === 'string' && data.avatarUrl.trim() ? data.avatarUrl : undefined;
  } catch {
    return undefined;
  }
}

export async function saveUserAvatarInFirestore(uid: string, avatarUrl: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    const safeUrl = safeMediaUrlForFirestore(avatarUrl) ?? '';
    await updateDoc(doc(db, 'users', uid), {
      avatarUrl: safeUrl,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadUserCloudState(user: User): Promise<{
  workspaces: BusinessWorkspaceData[];
  needsOnboarding: boolean;
}> {
  const uid = user.uid;
  const userPath = `users/${uid}`;

  try {
    const userRef = doc(db, 'users', uid);
    const existingUser = await getDoc(userRef);
    if (!existingUser.exists()) {
      await setDoc(
        userRef,
        stripUndefined({
          uid,
          email: user.email ?? 'owner@kaguadesk.africa',
          displayName: user.displayName ?? 'Shop Owner',
          avatarUrl: safeMediaUrlForFirestore(user.photoURL ?? undefined),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
    } else {
      await updateDoc(
        userRef,
        stripUndefined({
          email: user.email ?? 'owner@kaguadesk.africa',
          displayName: user.displayName ?? 'Shop Owner',
          updatedAt: serverTimestamp(),
        }),
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  const bizCollectionPath = 'businesses';
  try {
    const bizSnap = await getDocs(
      query(collection(db, bizCollectionPath), where('ownerId', '==', uid), limit(20)),
    );

    if (!bizSnap.empty) {
      const workspaces = await Promise.all(
        bizSnap.docs.map((d) => loadWorkspaceFromFirestore(d.id, uid)),
      );
      return { workspaces, needsOnboarding: false };
    }
    return { workspaces: [], needsOnboarding: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, bizCollectionPath);
  }
}

export async function seedDemoWorkspacesForUser(user: User): Promise<BusinessWorkspaceData[]> {
  const uid = user.uid;
  const safeUid = uid.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 20) || 'kagua';
  const seed1 = buildKampalaHardwareSeed(uid);
  const seed2 = buildSecondDemoBusinessSeed(uid);

  try {
    await seedSingleBusinessBatch(seed1, uid, `biz_${safeUid}_kampala`);
    await seedSingleBusinessBatch(seed2, uid, `biz_${safeUid}_savanna`);
    return [seed1, seed2];
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `businesses/biz_${safeUid}_kampala`);
  }
}

export async function ensureUserAndWorkspacesSeeded(user: User): Promise<BusinessWorkspaceData[]> {
  const { workspaces } = await loadUserCloudState(user);
  if (workspaces.length > 0) return workspaces;
  return seedDemoWorkspacesForUser(user);
}

export async function loadWorkspaceFromFirestore(
  businessId: string,
  uid: string,
): Promise<BusinessWorkspaceData> {
  try {
    const bizSnap = await getDoc(doc(db, 'businesses', businessId));
    if (!bizSnap.exists()) {
      throw new Error('Business workspace not found.');
    }
    const bizData = bizSnap.data();
    const business: BusinessProfile = {
      id: bizSnap.id,
      ownerId: bizData.ownerId,
      name: bizData.name,
      industry: bizData.industry,
      country: bizData.country,
      city: bizData.city,
      defaultCurrency: bizData.defaultCurrency,
      highValueThreshold: Number(bizData.highValueThreshold ?? 1000000),
      whatsappHandle: bizData.whatsappHandle,
      telegramHandle: bizData.telegramHandle,
      shopSlug: bizData.shopSlug,
      shopHeadline: bizData.shopHeadline,
      shopDescription: bizData.shopDescription,
      shopBannerUrl: bizData.shopBannerUrl,
      logoUrl: bizData.logoUrl,
      shopPublished: bizData.shopPublished ?? true,
      acceptedPayments: Array.isArray(bizData.acceptedPayments) ? bizData.acceptedPayments : undefined,
      paymentInstructions: bizData.paymentInstructions,
      momoPayInfo: bizData.momoPayInfo,
      airtelPayInfo: bizData.airtelPayInfo,
      bankTransferInfo: bizData.bankTransferInfo,
      deliveryInfo: bizData.deliveryInfo,
      categoryOrder: Array.isArray(bizData.categoryOrder) ? bizData.categoryOrder : undefined,
      seeded: Boolean(bizData.seeded),
    };

    const [
      agentsSnap,
      workersSnap,
      emailsSnap,
      itemsSnap,
      partiesSnap,
      txSnap,
      quotesSnap,
      docsSnap,
      shopOrdersSnap,
      proofsSnap,
    ] = await Promise.all([
      getDocs(query(collection(db, 'businesses', businessId, 'agents'), where('ownerId', '==', uid), limit(50))),
      getDocs(query(collection(db, 'businesses', businessId, 'workers'), where('ownerId', '==', uid), limit(50))),
      getDocs(query(collection(db, 'businesses', businessId, 'receiptEmails'), where('ownerId', '==', uid), limit(50))),
      getDocs(query(collection(db, 'businesses', businessId, 'items'), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'businesses', businessId, 'parties'), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'businesses', businessId, 'transactions'), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'businesses', businessId, 'quotations'), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'businesses', businessId, 'documents'), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'businesses', businessId, 'shopOrders'), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'businesses', businessId, 'proofLogs'), where('ownerId', '==', uid), limit(100))),
    ]);

    const agents: AgentConfig[] = agentsSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AgentConfig, 'id'>),
    }));

    const workers: WorkerContact[] = workersSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<WorkerContact, 'id'>),
    }));

    const receiptEmails: ReceiptEmailLog[] = emailsSnap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ReceiptEmailLog, 'id'>),
      }))
      .sort((a, b) => new Date(b.sentAtIso).getTime() - new Date(a.sentAtIso).getTime());

    const items: Item[] = itemsSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Item, 'id'>),
    }));

    const parties: Party[] = partiesSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Party, 'id'>),
    }));

    const transactions: LedgerTransaction[] = txSnap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<LedgerTransaction, 'id'>),
      }))
      .sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime());

    const quotations: Quotation[] = quotesSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Quotation, 'id'>),
    }));

    const documents: BusinessDocument[] = docsSnap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<BusinessDocument, 'id'>),
      }))
      .sort((a, b) => new Date(b.issueDate).getTime() - new Date(a.issueDate).getTime());

    const shopOrders: ShopOrder[] = shopOrdersSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: data.ownerId,
          orderNumber: data.orderNumber,
          customerName: data.customerName,
          customerPhone: data.customerPhone,
          deliveryNote: data.deliveryNote,
          items: Array.isArray(data.items) ? data.items : [],
          totalAmount: Number(data.totalAmount ?? 0),
          currency: data.currency,
          preferredPayment: data.preferredPayment,
          status: data.status,
          channel: data.channel,
          createdAtIso: timestampToIso(data.createdAt),
        } as ShopOrder;
      })
      .sort((a, b) => new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime());

    const proofLogs: ProofLog[] = proofsSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: data.ownerId,
          channel: data.channel,
          agentName: data.agentName,
          workerName: data.workerName,
          senderName: data.senderName,
          senderHandle: data.senderHandle,
          actionType: data.actionType,
          rawText: data.rawText,
          voiceTranscript: data.voiceTranscript,
          mediaUrl: data.mediaUrl,
          mediaType: data.mediaType,
          extractedSummary: data.extractedSummary,
          confidence: Number(data.confidence ?? 1),
          reviewStatus: data.reviewStatus,
          reviewReason: data.reviewReason,
          agentReply: data.agentReply,
          linkedRecordId: data.linkedRecordId,
          linkedRecordType: data.linkedRecordType,
          pendingMutation: data.pendingMutation,
          createdAtIso: timestampToIso(data.createdAt),
        } as ProofLog;
      })
      .sort((a, b) => new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime());

    let resources: BusinessResource[] = getLocalResources(businessId) ?? [];
    try {
      const resSnap = await getDocs(
        query(collection(db, 'businesses', businessId, 'resources'), where('ownerId', '==', uid), limit(100)),
      );
      if (!resSnap.empty) {
        resources = resSnap.docs
          .map((d) => {
            const rd = d.data();
            return {
              id: d.id,
              ownerId: rd.ownerId,
              kind: rd.kind,
              title: rd.title,
              description: rd.description,
              url: rd.url,
              imageUrl: rd.imageUrl,
              paymentDetails: rd.paymentDetails,
              linkedItemId: rd.linkedItemId,
              linkedItemName: rd.linkedItemName,
              shareWithCustomers: rd.shareWithCustomers !== false,
              createdAtIso: rd.createdAtIso || timestampToIso(rd.createdAt),
            } as BusinessResource;
          })
          .sort((a, b) => new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime());
        saveLocalResources(businessId, resources);
      }
    } catch {
      // Fall back cleanly to locally stored resources if collection rules are not yet published
    }

    return {
      business,
      agents,
      workers,
      receiptEmails,
      items,
      parties,
      transactions,
      quotations,
      documents,
      shopOrders,
      proofLogs,
      resources,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `businesses/${businessId}`);
  }
}

export async function saveResourceInFirestore(
  businessId: string,
  resource: BusinessResource,
  isNew: boolean,
): Promise<void> {
  try {
    const ref = doc(db, 'businesses', businessId, 'resources', resource.id);
    const payload = stripUndefined({
      kind: resource.kind,
      title: resource.title,
      description: resource.description,
      url: resource.url,
      imageUrl: safeMediaUrlForFirestore(resource.imageUrl),
      paymentDetails: resource.paymentDetails,
      linkedItemId: resource.linkedItemId,
      linkedItemName: resource.linkedItemName,
      shareWithCustomers: resource.shareWithCustomers,
      createdAtIso: resource.createdAtIso,
      updatedAt: serverTimestamp(),
    });
    if (isNew) {
      await setDoc(ref, {
        ...payload,
        ownerId: resource.ownerId,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (err) {
    console.warn('Firestore resource sync skipped (saved locally):', err);
  }
}

export async function deleteResourceInFirestore(
  businessId: string,
  resourceId: string,
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'businesses', businessId, 'resources', resourceId));
  } catch (err) {
    console.warn('Firestore resource delete skipped (removed locally):', err);
  }
}

export async function createBusinessInFirestore(
  business: BusinessProfile,
  initialAgent: AgentConfig,
): Promise<void> {
  const path = `businesses/${business.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'businesses', business.id),
      stripUndefined({
        ownerId: business.ownerId,
        name: business.name,
        industry: business.industry,
        country: business.country,
        city: business.city,
        defaultCurrency: business.defaultCurrency,
        highValueThreshold: business.highValueThreshold,
        whatsappHandle: business.whatsappHandle,
        telegramHandle: business.telegramHandle,
        shopSlug: business.shopSlug,
        shopHeadline: business.shopHeadline,
        shopDescription: business.shopDescription,
        shopBannerUrl: safeMediaUrlForFirestore(business.shopBannerUrl),
        logoUrl: safeMediaUrlForFirestore(business.logoUrl),
        shopPublished: business.shopPublished ?? true,
        acceptedPayments: business.acceptedPayments,
        paymentInstructions: business.paymentInstructions,
        momoPayInfo: business.momoPayInfo,
        airtelPayInfo: business.airtelPayInfo,
        bankTransferInfo: business.bankTransferInfo,
        deliveryInfo: business.deliveryInfo,
        categoryOrder: business.categoryOrder,
        seeded: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
    batch.set(
      doc(db, 'businesses', business.id, 'agents', initialAgent.id),
      stripUndefined({
        ownerId: initialAgent.ownerId,
        name: initialAgent.name,
        role: initialAgent.role,
        channel: initialAgent.channel,
        channelHandle: initialAgent.channelHandle,
        instructions: initialAgent.instructions,
        status: initialAgent.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
    await batch.commit();
    await syncPublicStorefrontInFirestore(business, []);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveBusinessSettingsInFirestore(business: BusinessProfile): Promise<void> {
  const path = `businesses/${business.id}`;
  try {
    await updateDoc(
      doc(db, 'businesses', business.id),
      stripUndefined({
        name: business.name,
        industry: business.industry,
        country: business.country,
        city: business.city,
        defaultCurrency: business.defaultCurrency,
        highValueThreshold: business.highValueThreshold,
        whatsappHandle: business.whatsappHandle,
        telegramHandle: business.telegramHandle,
        shopSlug: business.shopSlug,
        shopHeadline: business.shopHeadline,
        shopDescription: business.shopDescription,
        shopBannerUrl: safeMediaUrlForFirestore(business.shopBannerUrl),
        logoUrl: safeMediaUrlForFirestore(business.logoUrl),
        shopPublished: business.shopPublished ?? true,
        acceptedPayments: business.acceptedPayments,
        paymentInstructions: business.paymentInstructions,
        momoPayInfo: business.momoPayInfo,
        airtelPayInfo: business.airtelPayInfo,
        bankTransferInfo: business.bankTransferInfo,
        deliveryInfo: business.deliveryInfo,
        categoryOrder: business.categoryOrder,
        seeded: business.seeded,
        updatedAt: serverTimestamp(),
      }),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveAgentInFirestore(
  businessId: string,
  agent: AgentConfig,
  isNew: boolean,
): Promise<void> {
  const path = `businesses/${businessId}/agents/${agent.id}`;
  try {
    const ref = doc(db, 'businesses', businessId, 'agents', agent.id);
    if (isNew) {
      await setDoc(ref, {
        ownerId: agent.ownerId,
        name: agent.name,
        role: agent.role,
        channel: agent.channel,
        channelHandle: agent.channelHandle,
        instructions: agent.instructions,
        status: agent.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: agent.name,
        role: agent.role,
        channel: agent.channel,
        channelHandle: agent.channelHandle,
        instructions: agent.instructions,
        status: agent.status,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function saveWorkerInFirestore(
  businessId: string,
  worker: WorkerContact,
  isNew: boolean,
): Promise<void> {
  const path = `businesses/${businessId}/workers/${worker.id}`;
  try {
    const ref = doc(db, 'businesses', businessId, 'workers', worker.id);
    const payload = stripUndefined({
      name: worker.name,
      role: worker.role,
      phone: worker.phone,
      channel: worker.channel,
      channelHandle: worker.channelHandle,
      assignedAgentId: worker.assignedAgentId,
      status: worker.status,
      photoUrl: safeMediaUrlForFirestore(worker.photoUrl),
      updatedAt: serverTimestamp(),
    });
    if (isNew) {
      await setDoc(ref, {
        ...payload,
        ownerId: worker.ownerId,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function createReceiptEmailInFirestore(
  businessId: string,
  emailLog: ReceiptEmailLog,
): Promise<void> {
  const path = `businesses/${businessId}/receiptEmails/${emailLog.id}`;
  try {
    await setDoc(doc(db, 'businesses', businessId, 'receiptEmails', emailLog.id), {
      ownerId: emailLog.ownerId,
      toEmail: emailLog.toEmail,
      subject: emailLog.subject,
      bodyText: emailLog.bodyText,
      amount: emailLog.amount,
      currency: emailLog.currency,
      agentName: emailLog.agentName,
      status: emailLog.status,
      sentAtIso: emailLog.sentAtIso,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveItemInFirestore(businessId: string, item: Item, isNew: boolean): Promise<void> {
  const path = `businesses/${businessId}/items/${item.id}`;
  try {
    const ref = doc(db, 'businesses', businessId, 'items', item.id);
    const payload = stripUndefined({
      sku: item.sku,
      name: item.name,
      category: item.category,
      unit: item.unit,
      costPrice: item.costPrice,
      sellingPrice: item.sellingPrice,
      stockQty: item.stockQty,
      reorderLevel: item.reorderLevel,
      currency: item.currency,
      description: item.description,
      imageUrl: safeMediaUrlForFirestore(item.imageUrl),
      publishedToShop: item.publishedToShop ?? true,
      featuredInShop: item.featuredInShop ?? false,
      updatedAt: serverTimestamp(),
    });
    if (isNew) {
      await setDoc(ref, {
        ...payload,
        ownerId: item.ownerId,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function updateItemStockInFirestore(
  businessId: string,
  itemId: string,
  stockQty: number,
): Promise<void> {
  const path = `businesses/${businessId}/items/${itemId}`;
  try {
    await updateDoc(doc(db, 'businesses', businessId, 'items', itemId), {
      stockQty: Math.max(0, stockQty),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function savePartyInFirestore(
  businessId: string,
  party: Party,
  isNew: boolean,
): Promise<void> {
  const path = `businesses/${businessId}/parties/${party.id}`;
  try {
    const ref = doc(db, 'businesses', businessId, 'parties', party.id);
    const payload = stripUndefined({
      type: party.type,
      name: party.name,
      phone: party.phone,
      channelHandle: party.channelHandle,
      balance: party.balance,
      currency: party.currency,
      notes: party.notes,
      updatedAt: serverTimestamp(),
    });
    if (isNew) {
      await setDoc(ref, {
        ...payload,
        ownerId: party.ownerId,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function createTransactionInFirestore(
  businessId: string,
  tx: LedgerTransaction,
): Promise<void> {
  const path = `businesses/${businessId}/transactions/${tx.id}`;
  try {
    await setDoc(
      doc(db, 'businesses', businessId, 'transactions', tx.id),
      stripUndefined({
        ownerId: tx.ownerId,
        kind: tx.kind,
        title: tx.title,
        category: tx.category,
        partyName: tx.partyName,
        itemId: tx.itemId,
        itemName: tx.itemName,
        quantity: tx.quantity,
        unitPrice: tx.unitPrice,
        amount: tx.amount,
        currency: tx.currency,
        paymentMethod: tx.paymentMethod,
        status: tx.status,
        channel: tx.channel,
        agentName: tx.agentName,
        workerName: tx.workerName,
        proofId: tx.proofId,
        occurredAt: tx.occurredAt,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createQuotationInFirestore(
  businessId: string,
  quote: Quotation,
): Promise<void> {
  const path = `businesses/${businessId}/quotations/${quote.id}`;
  try {
    await setDoc(
      doc(db, 'businesses', businessId, 'quotations', quote.id),
      stripUndefined({
        ownerId: quote.ownerId,
        quoteNumber: quote.quoteNumber,
        customerName: quote.customerName,
        summary: quote.summary,
        totalAmount: quote.totalAmount,
        currency: quote.currency,
        status: quote.status,
        validUntil: quote.validUntil,
        channel: quote.channel,
        proofId: quote.proofId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateQuotationStatusInFirestore(
  businessId: string,
  quotationId: string,
  status: Quotation['status'],
): Promise<void> {
  const path = `businesses/${businessId}/quotations/${quotationId}`;
  try {
    await updateDoc(doc(db, 'businesses', businessId, 'quotations', quotationId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createDocumentInFirestore(
  businessId: string,
  docRec: BusinessDocument,
): Promise<void> {
  const path = `businesses/${businessId}/documents/${docRec.id}`;
  try {
    await setDoc(
      doc(db, 'businesses', businessId, 'documents', docRec.id),
      stripUndefined({
        ownerId: docRec.ownerId,
        docType: docRec.docType,
        docNumber: docRec.docNumber,
        customerName: docRec.customerName,
        customerPhone: docRec.customerPhone,
        customerEmail: docRec.customerEmail,
        summary: docRec.summary,
        lineItems: docRec.lineItems.slice(0, 20),
        subtotal: docRec.subtotal,
        taxRate: docRec.taxRate,
        taxAmount: docRec.taxAmount,
        totalAmount: docRec.totalAmount,
        paidAmount: docRec.paidAmount,
        currency: docRec.currency,
        paymentMethod: docRec.paymentMethod,
        status: docRec.status,
        issueDate: docRec.issueDate,
        dueDate: docRec.dueDate,
        notes: docRec.notes,
        channel: docRec.channel,
        agentName: docRec.agentName,
        linkedTransactionId: docRec.linkedTransactionId,
        proofId: docRec.proofId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDocumentPaymentInFirestore(
  businessId: string,
  docId: string,
  updates: Pick<BusinessDocument, 'paidAmount' | 'paymentMethod' | 'status' | 'linkedTransactionId'>,
): Promise<void> {
  const path = `businesses/${businessId}/documents/${docId}`;
  try {
    await updateDoc(
      doc(db, 'businesses', businessId, 'documents', docId),
      stripUndefined({
        paidAmount: updates.paidAmount,
        paymentMethod: updates.paymentMethod,
        status: updates.status,
        linkedTransactionId: updates.linkedTransactionId,
        updatedAt: serverTimestamp(),
      }),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createProofLogInFirestore(
  businessId: string,
  proof: ProofLog,
): Promise<void> {
  const path = `businesses/${businessId}/proofLogs/${proof.id}`;
  try {
    await setDoc(
      doc(db, 'businesses', businessId, 'proofLogs', proof.id),
      stripUndefined({
        ownerId: proof.ownerId,
        channel: proof.channel,
        agentName: proof.agentName,
        workerName: proof.workerName,
        senderName: proof.senderName,
        senderHandle: proof.senderHandle,
        actionType: proof.actionType,
        rawText: proof.rawText,
        voiceTranscript: proof.voiceTranscript,
        mediaUrl: safeMediaUrlForFirestore(proof.mediaUrl),
        mediaType: proof.mediaType,
        extractedSummary: proof.extractedSummary,
        confidence: proof.confidence,
        reviewStatus: proof.reviewStatus,
        reviewReason: proof.reviewReason,
        agentReply: proof.agentReply,
        linkedRecordId: proof.linkedRecordId,
        linkedRecordType: proof.linkedRecordType,
        pendingMutation: sanitizePendingMutationForFirestore(proof.pendingMutation),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function reviewProofAndTransactionInFirestore(
  businessId: string,
  proofId: string,
  reviewStatus: 'approved' | 'rejected',
  reviewReason: string,
  linkedTransactionId?: string,
  linkedRecord?: { id: string; type: string },
): Promise<void> {
  const path = `businesses/${businessId}/proofLogs/${proofId}`;
  try {
    const batch = writeBatch(db);
    batch.update(
      doc(db, 'businesses', businessId, 'proofLogs', proofId),
      stripUndefined({
        reviewStatus,
        reviewReason,
        linkedRecordId: linkedRecord?.id,
        linkedRecordType: linkedRecord?.type,
        updatedAt: serverTimestamp(),
      }),
    );
    if (linkedTransactionId) {
      batch.update(doc(db, 'businesses', businessId, 'transactions', linkedTransactionId), {
        status: reviewStatus === 'approved' ? 'posted' : 'rejected',
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createShopOrderInFirestore(
  businessId: string,
  order: ShopOrder,
): Promise<void> {
  const path = `businesses/${businessId}/shopOrders/${order.id}`;
  try {
    await setDoc(
      doc(db, 'businesses', businessId, 'shopOrders', order.id),
      stripUndefined({
        ownerId: order.ownerId,
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        deliveryNote: order.deliveryNote,
        items: order.items,
        totalAmount: order.totalAmount,
        currency: order.currency,
        preferredPayment: order.preferredPayment,
        status: order.status,
        channel: order.channel,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateShopOrderStatusInFirestore(
  businessId: string,
  orderId: string,
  status: ShopOrder['status'],
): Promise<void> {
  const path = `businesses/${businessId}/shopOrders/${orderId}`;
  try {
    await updateDoc(doc(db, 'businesses', businessId, 'shopOrders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncPublicStorefrontInFirestore(
  business: BusinessProfile,
  items: Item[],
): Promise<void> {
  if (!business.shopSlug) return;
  const shopSlug = business.shopSlug;
  const storefrontRef = doc(db, 'storefronts', shopSlug);
  try {
    const existingStorefront = await getDoc(storefrontRef);
    const batch = writeBatch(db);
    const baseStorefront = stripUndefined({
      ownerId: business.ownerId,
      businessId: business.id,
      shopSlug,
      businessName: business.name,
      industry: business.industry,
      city: business.city,
      country: business.country,
      defaultCurrency: business.defaultCurrency,
      shopHeadline: business.shopHeadline,
      shopDescription: business.shopDescription,
      shopBannerUrl: safeMediaUrlForFirestore(business.shopBannerUrl),
      logoUrl: safeMediaUrlForFirestore(business.logoUrl),
      whatsappHandle: business.whatsappHandle,
      telegramHandle: business.telegramHandle,
      acceptedPayments: business.acceptedPayments ?? ['MTN MoMo', 'Airtel Money', 'Cash'],
      paymentInstructions: business.paymentInstructions,
      momoPayInfo: business.momoPayInfo,
      airtelPayInfo: business.airtelPayInfo,
      bankTransferInfo: business.bankTransferInfo,
      deliveryInfo: business.deliveryInfo,
      categoryOrder: business.categoryOrder,
      shopPublished: business.shopPublished ?? true,
      updatedAt: serverTimestamp(),
    });
    if (existingStorefront.exists()) {
      batch.update(storefrontRef, baseStorefront);
    } else {
      batch.set(storefrontRef, {
        ...baseStorefront,
        createdAt: serverTimestamp(),
      });
    }

    for (const item of items) {
      const prodRef = doc(db, 'storefronts', shopSlug, 'products', item.id);
      batch.set(
        prodRef,
        stripUndefined({
          ownerId: business.ownerId,
          businessId: business.id,
          sku: item.sku,
          name: item.name,
          category: item.category,
          unit: item.unit,
          sellingPrice: item.sellingPrice,
          stockQty: item.stockQty,
          currency: item.currency,
          description: item.description,
          imageUrl: safeMediaUrlForFirestore(item.imageUrl),
          published: item.publishedToShop ?? true,
          featured: item.featuredInShop ?? false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
    }
    await batch.commit();
  } catch (error) {
    console.warn('Public storefront sync skipped:', error);
  }
}

export async function loadPublicStorefrontFromFirestore(
  shopSlug: string,
): Promise<PublicStorefrontData | null> {
  try {
    const storefrontSnap = await getDoc(doc(db, 'storefronts', shopSlug));
    if (!storefrontSnap.exists()) return null;
    const data = storefrontSnap.data();
    if (data.shopPublished === false) return null;

    const prodSnap = await getDocs(
      query(
        collection(db, 'storefronts', shopSlug, 'products'),
        where('published', '==', true),
        limit(100),
      ),
    );

    return {
      businessId: data.businessId,
      shopSlug: data.shopSlug,
      businessName: data.businessName,
      industry: data.industry,
      city: data.city,
      country: data.country,
      defaultCurrency: data.defaultCurrency,
      shopHeadline: data.shopHeadline,
      shopDescription: data.shopDescription,
      shopBannerUrl: data.shopBannerUrl,
      logoUrl: data.logoUrl,
      whatsappHandle: data.whatsappHandle,
      telegramHandle: data.telegramHandle,
      acceptedPayments: Array.isArray(data.acceptedPayments) ? data.acceptedPayments : ['Cash'],
      paymentInstructions: data.paymentInstructions,
      momoPayInfo: data.momoPayInfo,
      airtelPayInfo: data.airtelPayInfo,
      bankTransferInfo: data.bankTransferInfo,
      deliveryInfo: data.deliveryInfo,
      categoryOrder: Array.isArray(data.categoryOrder) ? data.categoryOrder : undefined,
      shopPublished: Boolean(data.shopPublished),
      products: prodSnap.docs.map((d) => {
        const pd = d.data();
        return {
          id: d.id,
          sku: pd.sku,
          name: pd.name,
          category: pd.category,
          unit: pd.unit,
          sellingPrice: Number(pd.sellingPrice ?? 0),
          stockQty: Number(pd.stockQty ?? 0),
          currency: pd.currency,
          description: pd.description,
          imageUrl: pd.imageUrl,
          published: Boolean(pd.published),
          featured: Boolean(pd.featured),
        };
      }),
    };
  } catch {
    return null;
  }
}
