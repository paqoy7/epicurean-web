'use client';

import React, { useState } from 'react';
import { CheckCircle2, Clock, AlertCircle, Plus, Trash2, DollarSign, ShoppingBag, TrendingUp, ArrowDownRight, ArrowUpRight } from 'lucide-react';

interface AdminModulesProps {
  activeTab: 'sales' | 'report' | 'purchases';
  orders: any[];
  purchases: any[];
  supabase: any;
  onRefresh: () => void;
  onOpenManualOrder: () => void;
  onOpenInvoice: (order: any) => void;
}

export default function AdminModules({
  activeTab,
  orders,
  purchases,
  supabase,
  onRefresh,
  onOpenManualOrder,
  onOpenInvoice
}: AdminModulesProps) {
  const [payModalOrder, setPayModalOrder] = useState<any | null>(null);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payDate, setPayDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [isSavingPay, setIsSavingPay] = useState(false);

  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);
  const [pSupplier, setPSupplier] = useState('');
  const [pCategory, setPCategory] = useState('Green Beans');
  const [pItemName, setPItemName] = useState('');
  const [pQty, setPQty] = useState<number>(1);
  const [pUnitPrice, setPUnitPrice] = useState<number>(0);
  const [pDate, setPDate] = useState(new Date().toISOString().split('T')[0]);
  const [pDueDate, setPDueDate] = useState('');
  const [pStatus, setPStatus] = useState<'Unpaid' | 'Paid'>('Unpaid');
  const [pNotes, setPNotes] = useState('');

  const validOrders = orders.filter(o => o.status !== 'Rejected');

  const totalSales = validOrders.reduce((acc, o) => acc + Number(o.totalAmount || 0), 0);
  const totalPaidSales = validOrders.reduce((acc, o) => {
    if (o.paymentStatus === 'Paid') return acc + Number(o.totalAmount || 0);
    return acc + Number(o.paidAmount || 0);
  }, 0);
  const totalUnpaidSales = Math.max(0, totalSales - totalPaidSales);

  const totalPurchases = purchases.reduce((acc, p) => acc + Number(p.totalAmount || 0), 0);
  const totalPaidPurchases = purchases
    .filter(p => p.paymentStatus === 'Paid')
    .reduce((acc, p) => acc + Number(p.totalAmount || 0), 0);
  const totalUnpaidPurchases = Math.max(0, totalPurchases - totalPaidPurchases);

  const netCashflow = totalPaidSales - totalPaidPurchases;

  const openReceivePayment = (order: any) => {
    const remaining = Math.max(0, Number(order.totalAmount || 0) - Number(order.paidAmount || 0));
    setPayModalOrder(order);
    setPayAmount(remaining);
    setPayDate(new Date().toISOString().split('T')[0]);
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalOrder) return;
    setIsSavingPay(true);

    const newPaid = Number(payModalOrder.paidAmount || 0) + Number(payAmount || 0);
    const total = Number(payModalOrder.totalAmount || 0);
    const newStatus = newPaid >= total ? 'Paid' : newPaid > 0 ? 'Partial' : 'Unpaid';

    const { error } = await supabase
      .from('orders')
      .update({
        paid_amount: newPaid,
        payment_status: newStatus,
        paid_at: payDate
      })
      .eq('id', payModalOrder.id);

    setIsSavingPay(false);
    if (error) {
      alert('Gagal menyimpan pembayaran: ' + error.message);
    } else {
      alert(`Pembayaran Rp ${Number(payAmount).toLocaleString('id-ID')} dicatat (${newStatus}).`);
      setPayModalOrder(null);
      onRefresh();
    }
  };

  const handleCreatePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    const total = Number(pQty || 0) * Number(pUnitPrice || 0);
    const newId = `PO-${Date.now().toString().slice(-6)}`;

    const { error } = await supabase.from('purchases').insert({
      id: newId,
      supplier_name: pSupplier.trim(),
      category: pCategory,
      items: [{ name: pItemName.trim(), qty: Number(pQty), unitPrice: Number(pUnitPrice), total }],
      total_amount: total,
      payment_status: pStatus,
      paid_at: pStatus === 'Paid' ? pDate : null,
      purchase_date: pDate,
      due_date: pDueDate || null,
      notes: pNotes.trim() || null,
      created_at: pDate
    });

    if (error) {
      alert('Gagal mencatat pembelian: ' + error.message);
    } else {
      alert(`Pembelian ${newId} berhasil disimpan!`);
      setIsPurchaseModalOpen(false);
      setPSupplier('');
      setPItemName('');
      setPQty(1);
      setPUnitPrice(0);
      setPNotes('');
      onRefresh();
    }
  };

  const handleTogglePurchasePaid = async (p: any) => {
    const nextStatus = p.paymentStatus === 'Paid' ? 'Unpaid' : 'Paid';
    const paidAt = nextStatus === 'Paid' ? new Date().toISOString().split('T')[0] : null;
    await supabase.from('purchases').update({ payment_status: nextStatus, paid_at: paidAt }).eq('id', p.id);
    onRefresh();
  };

  const handleDeletePurchase = async (id: string) => {
    if (!confirm('Hapus catatan pembelian ini?')) return;
    await supabase.from('purchases').delete().eq('id', id);
    onRefresh();
  };

  if (activeTab === 'sales') {
    return (
      <div className="space-y-6 font-mono text-xs">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[#1F1C19] p-5 border border-[#2E2B27]">
          <div>
            <h2 className="text-lg font-serif text-[#EFECE6]">Sales & Receive Payment</h2>
            <p className="text-[11px] text-[#8C8479]">Catat order manual dan terima pembayaran invoice yang langsung masuk ke Report.</p>
          </div>
          <button
            onClick={onOpenManualOrder}
            className="bg-[#C8A97E] hover:bg-[#b5956a] text-[#181614] px-4 py-2 font-bold flex items-center space-x-2 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Buat Invoice / Order Manual</span>
          </button>
        </div>

        <div className="border border-[#2E2B27] bg-[#1F1C19] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#181614] border-b border-[#2E2B27] text-[10px] text-[#8C8479] uppercase">
                <th className="p-3">Invoice</th>
                <th className="p-3">Customer</th>
                <th className="p-3">Tanggal</th>
                <th className="p-3 text-right">Total Tagihan</th>
                <th className="p-3 text-right">Sudah Masuk</th>
                <th className="p-3 text-center">Status Bayar</th>
                <th className="p-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2E2B27]">
              {validOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-[#8C8479]">Belum ada data penjualan.</td>
                </tr>
              ) : (
                validOrders.map((o) => {
                  const paid = o.paymentStatus === 'Paid' ? o.totalAmount : Number(o.paidAmount || 0);
                  const isPaid = o.paymentStatus === 'Paid' || paid >= o.totalAmount;
                  const isPartial = !isPaid && paid > 0;
                  return (
                    <tr key={o.id} className="hover:bg-[#25221E]">
                      <td className="p-3 text-[#C8A97E] font-bold">{o.id}</td>
                      <td className="p-3">
                        <div className="text-[#EFECE6] font-sans font-medium">{o.companyName}</div>
                        <div className="text-[10px] text-[#8C8479]">{o.customerName}</div>
                      </td>
                      <td className="p-3 text-[#A39B8E]">
                        <div>{o.createdAt}</div>
                        {o.dueDate && <div className="text-[10px] text-rose-400">Jatuh tempo: {o.dueDate}</div>}
                      </td>
                      <td className="p-3 text-right text-[#EFECE6]">Rp {Number(o.totalAmount || 0).toLocaleString('id-ID')}</td>
                      <td className="p-3 text-right text-emerald-400">Rp {paid.toLocaleString('id-ID')}</td>
                      <td className="p-3 text-center">
                        {isPaid ? (
                          <span className="px-2 py-0.5 border border-emerald-700/50 bg-emerald-900/40 text-emerald-300 text-[10px] font-bold uppercase">Paid</span>
                        ) : isPartial ? (
                          <span className="px-2 py-0.5 border border-amber-700/50 bg-amber-900/40 text-amber-300 text-[10px] font-bold uppercase">Partial</span>
                        ) : (
                          <span className="px-2 py-0.5 border border-rose-700/50 bg-rose-900/40 text-rose-300 text-[10px] font-bold uppercase">Unpaid</span>
                        )}
                      </td>
                      <td className="p-3 text-right space-x-2 whitespace-nowrap">
                        <button
                          onClick={() => onOpenInvoice(o)}
                          className="border border-[#38332E] hover:border-[#C8A97E] px-2.5 py-1 text-[#EFECE6] cursor-pointer"
                        >
                          PDF
                        </button>
                        {!isPaid && (
                          <button
                            onClick={() => openReceivePayment(o)}
                            className="bg-emerald-700 hover:bg-emerald-600 text-white px-2.5 py-1 font-bold cursor-pointer"
                          >
                            Receive Payment
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {payModalOrder && (
          <div className="fixed inset-0 bg-black/80 z-50 flex justify-center items-center p-4">
            <div className="bg-[#1F1C19] border border-[#C8A97E] w-full max-w-md p-6 space-y-4">
              <h3 className="text-base font-serif text-[#EFECE6]">Receive Payment - {payModalOrder.id}</h3>
              <p className="text-[#8C8479]">
                Customer: <strong className="text-[#EFECE6]">{payModalOrder.companyName}</strong>
              </p>
              <form onSubmit={handleSavePayment} className="space-y-3">
                <div>
                  <label className="block text-[#8C8479] mb-1">Nominal Diterima (Rp)</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={payAmount}
                    onChange={(e) => setPayAmount(Number(e.target.value))}
                    className="w-full bg-[#181614] border border-[#38332E] p-2 text-[#EFECE6]"
                  />
                </div>
                <div>
                  <label className="block text-[#8C8479] mb-1">Tanggal Uang Masuk</label>
                  <input
                    type="date"
                    required
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full bg-[#181614] border border-[#38332E] p-2 text-[#EFECE6]"
                  />
                </div>
                <div className="flex justify-end space-x-2 pt-2">
                  <button type="button" onClick={() => setPayModalOrder(null)} className="border border-[#38332E] px-4 py-2 text-[#8C8479] cursor-pointer">Batal</button>
                  <button type="submit" disabled={isSavingPay} className="bg-emerald-700 hover:bg-emerald-600 text-white font-bold px-4 py-2 cursor-pointer">
                    {isSavingPay ? 'Menyimpan...' : 'Simpan Pembayaran'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeTab === 'report') {
    const unpaidList = validOrders.filter(o => o.paymentStatus !== 'Paid' && Number(o.paidAmount || 0) < Number(o.totalAmount || 0));
    const paidList = validOrders.filter(o => o.paymentStatus === 'Paid' || Number(o.paidAmount || 0) >= Number(o.totalAmount || 0));

    return (
      <div className="space-y-6 font-mono text-xs">
        <div className="bg-[#1F1C19] p-5 border border-[#2E2B27]">
          <h2 className="text-lg font-serif text-[#EFECE6]">Financial & Cashflow Report</h2>
          <p className="text-[11px] text-[#8C8479]">Ringkasan otomatis dari transaksi Sales dan Pembelian Bahan Baku.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#1F1C19] border border-[#2E2B27] p-5 space-y-1">
            <div className="flex items-center justify-between text-[#8C8479]">
              <span>TOTAL SALES</span>
              <TrendingUp className="h-4 w-4 text-[#C8A97E]" />
            </div>
            <div className="text-xl font-bold text-[#EFECE6]">Rp {totalSales.toLocaleString('id-ID')}</div>
            <div className="text-[10px] text-[#8C8479]">{validOrders.length} invoice aktif</div>
          </div>

          <div className="bg-[#1F1C19] border border-emerald-900/50 p-5 space-y-1">
            <div className="flex items-center justify-between text-emerald-400">
              <span>UANG SUDAH MASUK</span>
              <ArrowDownRight className="h-4 w-4" />
            </div>
            <div className="text-xl font-bold text-emerald-300">Rp {totalPaidSales.toLocaleString('id-ID')}</div>
            <div className="text-[10px] text-[#8C8479]">{paidList.length} invoice lunas</div>
          </div>

          <div className="bg-[#1F1C19] border border-rose-900/50 p-5 space-y-1">
            <div className="flex items-center justify-between text-rose-400">
              <span>BELUM MASUK (PIUTANG)</span>
              <AlertCircle className="h-4 w-4" />
            </div>
            <div className="text-xl font-bold text-rose-300">Rp {totalUnpaidSales.toLocaleString('id-ID')}</div>
            <div className="text-[10px] text-[#8C8479]">{unpaidList.length} invoice belum lunas</div>
          </div>

          <div className="bg-[#1F1C19] border border-[#C8A97E]/40 p-5 space-y-1">
            <div className="flex items-center justify-between text-[#C8A97E]">
              <span>NET CASHFLOW</span>
              <DollarSign className="h-4 w-4" />
            </div>
            <div className="text-xl font-bold text-[#C8A97E]">Rp {netCashflow.toLocaleString('id-ID')}</div>
            <div className="text-[10px] text-[#8C8479]">Masuk - Keluar Bahan Baku</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="border border-[#2E2B27] bg-[#1F1C19] p-5 space-y-3">
            <h3 className="text-sm font-serif text-rose-300 border-b border-[#2E2B27] pb-2">Daftar Belum Terbayar ({unpaidList.length})</h3>
            {unpaidList.length === 0 ? (
              <p className="text-[#8C8479] py-4">Semua invoice sudah lunas.</p>
            ) : (
              <div className="divide-y divide-[#2E2B27]">
                {unpaidList.map(o => (
                  <div key={o.id} className="py-2.5 flex justify-between items-center">
                    <div>
                      <span className="text-[#EFECE6] font-bold">{o.companyName}</span>
                      <span className="block text-[10px] text-[#8C8479]">{o.id} | Jatuh tempo: {o.dueDate || '-'}</span>
                    </div>
                    <span className="text-rose-300 font-bold">
                      Rp {Math.max(0, Number(o.totalAmount) - Number(o.paidAmount || 0)).toLocaleString('id-ID')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border border-[#2E2B27] bg-[#1F1C19] p-5 space-y-3">
            <h3 className="text-sm font-serif text-emerald-300 border-b border-[#2E2B27] pb-2">Ringkasan Pembelian Bahan Baku</h3>
            <div className="space-y-2 py-2">
              <div className="flex justify-between">
                <span className="text-[#8C8479]">Total Pembelian:</span>
                <span className="text-[#EFECE6]">Rp {totalPurchases.toLocaleString('id-ID')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8C8479]">Sudah Dibayar ke Supplier:</span>
                <span className="text-emerald-300">Rp {totalPaidPurchases.toLocaleString('id-ID')}</span>
              </div>
              <div className="flex justify-between border-t border-[#2E2B27] pt-2">
                <span className="text-[#8C8479]">Hutang Usaha (Belum Dibayar):</span>
                <span className="text-amber-300 font-bold">Rp {totalUnpaidPurchases.toLocaleString('id-ID')}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 font-mono text-xs">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[#1F1C19] p-5 border border-[#2E2B27]">
        <div>
          <h2 className="text-lg font-serif text-[#EFECE6]">Pembelian Bahan Baku (Purchasing)</h2>
          <p className="text-[11px] text-[#8C8479]">Catat pembelian Green Beans, kemasan, gas, dan bahan operasional lainnya.</p>
        </div>
        <button
          onClick={() => setIsPurchaseModalOpen(true)}
          className="bg-[#C8A97E] hover:bg-[#b5956a] text-[#181614] px-4 py-2 font-bold flex items-center space-x-2 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Catat Pembelian Baru</span>
        </button>
      </div>

      <div className="border border-[#2E2B27] bg-[#1F1C19] overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#181614] border-b border-[#2E2B27] text-[10px] text-[#8C8479] uppercase">
              <th className="p-3">ID PO</th>
              <th className="p-3">Supplier</th>
              <th className="p-3">Kategori / Item</th>
              <th className="p-3">Tanggal</th>
              <th className="p-3 text-right">Total</th>
              <th className="p-3 text-center">Status</th>
              <th className="p-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#2E2B27]">
            {purchases.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-[#8C8479]">Belum ada catatan pembelian bahan baku.</td>
              </tr>
            ) : (
              purchases.map(p => (
                <tr key={p.id} className="hover:bg-[#25221E]">
                  <td className="p-3 text-[#C8A97E] font-bold">{p.id}</td>
                  <td className="p-3 text-[#EFECE6]">{p.supplierName}</td>
                  <td className="p-3">
                    <div className="text-[#EFECE6]">{p.items?.[0]?.name || '-'}</div>
                    <div className="text-[10px] text-[#8C8479]">{p.category}</div>
                  </td>
                  <td className="p-3 text-[#A39B8E]">{p.purchaseDate}</td>
                  <td className="p-3 text-right text-[#EFECE6] font-bold">Rp {Number(p.totalAmount || 0).toLocaleString('id-ID')}</td>
                  <td className="p-3 text-center">
                    <button
                      onClick={() => handleTogglePurchasePaid(p)}
                      className={`px-2 py-0.5 text-[10px] font-bold uppercase border cursor-pointer ${
                        p.paymentStatus === 'Paid'
                          ? 'bg-emerald-900/40 text-emerald-300 border-emerald-700/50'
                          : 'bg-amber-900/40 text-amber-300 border-amber-700/50'
                      }`}
                    >
                      {p.paymentStatus}
                    </button>
                  </td>
                  <td className="p-3 text-right">
                    <button onClick={() => handleDeletePurchase(p.id)} className="text-[#8C8479] hover:text-rose-400 cursor-pointer">
                      <Trash2 className="h-3.5 w-3.5 inline" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {isPurchaseModalOpen && (
        <div className="fixed inset-0 bg-black/80 z-50 flex justify-center items-center p-4">
          <div className="bg-[#1F1C19] border border-[#C8A97E] w-full max-w-lg p-6 space-y-4">
            <h3 className="text-base font-serif text-[#EFECE6]">Catat Pembelian Bahan Baku</h3>
            <form onSubmit={handleCreatePurchase} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Nama Supplier *" value={pSupplier} onChange={e => setPSupplier(e.target.value)} className="bg-[#181614] border border-[#38332E] p-2 text-[#EFECE6]" />
                <select value={pCategory} onChange={e => setPCategory(e.target.value)} className="bg-[#181614] border border-[#38332E] p-2 text-[#EFECE6]">
                  <option value="Green Beans">Green Beans</option>
                  <option value="Packaging">Packaging / Pouch</option>
                  <option value="Gas & Operasional">Gas & Operasional</option>
                  <option value="Lainnya">Lainnya</option>
                </select>
              </div>
              <input required placeholder="Nama Item (mis. Greenbean Kerinci Natural) *" value={pItemName} onChange={e => setPItemName(e.target.value)} className="w-full bg-[#181614] border border-[#38332E] p-2 text-[#EFECE6]" />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#8C8479] mb-1">Qty (Kg/Pcs)</label>
                  <input type="number" min={1} required value={pQty} onChange={e => setPQty(Number(e.target.value))} className="w-full bg-[#181614] border border-[#38332E] p-2 text-[#EFECE6]" />
                </div>
                <div>
                  <label className="block text-[#8C8479] mb-1">Harga Satuan (Rp)</label>
                  <input type="number" min={0} required value={pUnitPrice} onChange={e => setPUnitPrice(Number(e.target.value))} className="w-full bg-[#181614] border border-[#38332E] p-2 text-[#EFECE6]" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[#8C8479] mb-1">Tgl Beli</label>
                  <input type="date" value={pDate} onChange={e => setPDate(e.target.value)} className="w-full bg-[#181614] border border-[#38332E] p-2 text-[#EFECE6]" />
                </div>
                <div>
                  <label className="block text-[#8C8479] mb-1">Jatuh Tempo</label>
                  <input type="date" value={pDueDate} onChange={e => setPDueDate(e.target.value)} className="w-full bg-[#181614] border border-[#38332E] p-2 text-[#EFECE6]" />
                </div>
                <div>
                  <label className="block text-[#8C8479] mb-1">Status</label>
                  <select value={pStatus} onChange={e => setPStatus(e.target.value as any)} className="w-full bg-[#181614] border border-[#38332E] p-2 text-[#EFECE6]">
                    <option value="Unpaid">Unpaid</option>
                    <option value="Paid">Paid</option>
                  </select>
                </div>
              </div>
              <textarea rows={2} placeholder="Catatan tambahan (opsional)" value={pNotes} onChange={e => setPNotes(e.target.value)} className="w-full bg-[#181614] border border-[#38332E] p-2 text-[#EFECE6]" />
              <div className="flex justify-end space-x-2 pt-2">
                <button type="button" onClick={() => setIsPurchaseModalOpen(false)} className="border border-[#38332E] px-4 py-2 text-[#8C8479] cursor-pointer">Batal</button>
                <button type="submit" className="bg-[#C8A97E] text-[#181614] font-bold px-4 py-2 cursor-pointer">Simpan Pembelian</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}