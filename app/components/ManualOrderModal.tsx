'use client';

import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, FileText } from 'lucide-react';

interface Product {
  id: string;
  name: string;
  category: string;
  pricePerKg: number;
  pricePer200g: number;
}

interface ManualItem {
  id: string;
  productId: string;
  name: string;
  quantityGram: number;
  unitPrice: number;
  quantity: number;
  totalPrice: number;
}

interface ManualOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  resellers: { username: string; companyName?: string }[];
  supabase: any;
  onSuccess: () => void;
}

export default function ManualOrderModal({
  isOpen,
  onClose,
  products,
  resellers,
  supabase,
  onSuccess
}: ManualOrderModalProps) {
  const todayStr = new Date().toISOString().split('T')[0];

  const [invoiceNo, setInvoiceNo] = useState(`ORD-${Date.now().toString().slice(-6)}`);
  const [customerType, setCustomerType] = useState<'cafe' | 'perorangan'>('cafe');
  const [selectedPreset, setSelectedPreset] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');

  const [orderDate, setOrderDate] = useState(todayStr);
  const [shippingDate, setShippingDate] = useState(todayStr);
  const [paymentTerm, setPaymentTerm] = useState<'transfer' | 'kontra_bon_15' | 'kontra_bon_30' | 'custom_net'>('kontra_bon_15');
  const [customNetDays, setCustomNetDays] = useState<number>(15);
  const [dueDate, setDueDate] = useState('');
  const [status, setStatus] = useState<'Pending Approval' | 'Roasting Process' | 'Ready for Shipping' | 'Delivered'>('Roasting Process');

  const [items, setItems] = useState<ManualItem[]>([
    { id: '1', productId: 'CUSTOM', name: '', quantityGram: 1000, unitPrice: 0, quantity: 1, totalPrice: 0 }
  ]);
  const [shippingCost, setShippingCost] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setInvoiceNo(`ORD-${Date.now().toString().slice(-6)}`);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!orderDate) return;
    const base = new Date(orderDate);
    let addDays = 0;

    if (paymentTerm === 'kontra_bon_15') addDays = 15;
    else if (paymentTerm === 'kontra_bon_30') addDays = 30;
    else if (paymentTerm === 'custom_net') addDays = Number(customNetDays || 0);

    base.setDate(base.getDate() + addDays);
    setDueDate(base.toISOString().split('T')[0]);
  }, [orderDate, paymentTerm, customNetDays]);

  if (!isOpen) return null;

  const handlePresetCustomer = (username: string) => {
    setSelectedPreset(username);
    const found = resellers.find(r => r.username === username);
    if (found) {
      setCustomerName(found.username);
      setCompanyName(found.companyName || found.username);
      setCustomerType('cafe');
    } else {
      setCustomerName('');
      setCompanyName('');
    }
  };

  const handleAddRow = () => {
    setItems([
      ...items,
      { id: Date.now().toString(), productId: 'CUSTOM', name: '', quantityGram: 1000, unitPrice: 0, quantity: 1, totalPrice: 0 }
    ]);
  };

  const handleRemoveRow = (id: string) => {
    if (items.length === 1) return;
    setItems(items.filter(item => item.id !== id));
  };

  const handleSelectProductRow = (rowId: string, value: string) => {
    setItems(items.map(row => {
      if (row.id !== rowId) return row;

      if (value === 'CUSTOM') {
        return { ...row, productId: 'CUSTOM', name: '', unitPrice: 0, totalPrice: 0 };
      }

      const [prodId, pack] = value.split('::');
      const prod = products.find(p => p.id === prodId);
      if (!prod) return row;

      const is200g = pack === '200g';
      const unitPrice = is200g ? (prod.pricePer200g || Math.round(prod.pricePerKg * 0.25)) : prod.pricePerKg;
      const gram = is200g ? 200 : 1000;
      const label = `${prod.name} (${is200g ? '200g' : '1 Kg'})`;

      return {
        ...row,
        productId: prod.id,
        name: label,
        quantityGram: gram,
        unitPrice,
        totalPrice: unitPrice * row.quantity
      };
    }));
  };

  const handleRowChange = (rowId: string, field: keyof ManualItem, val: any) => {
    setItems(items.map(row => {
      if (row.id !== rowId) return row;
      const updated = { ...row, [field]: val };
      updated.totalPrice = Number(updated.unitPrice || 0) * Number(updated.quantity || 0);
      return updated;
    }));
  };

  const subtotal = items.reduce((acc, item) => acc + item.totalPrice, 0);
  const totalAmount = subtotal + Number(shippingCost || 0);

  const handleSaveManualOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || items.some(i => !i.name.trim())) {
      alert('Nama pelanggan dan nama item wajib diisi.');
      return;
    }

    setIsSubmitting(true);

    const dbPaymentMethod =
      paymentTerm === 'custom_net'
        ? (customNetDays >= 30 ? 'kontra_bon_30' : customNetDays > 0 ? 'kontra_bon_15' : 'transfer')
        : paymentTerm;

    const cleanId = invoiceNo.startsWith('ORD-') ? invoiceNo : `ORD-${invoiceNo}`;

    const { error } = await supabase.from('orders').insert({
      id: cleanId,
      customer_type: customerType,
      customer_name: customerName.trim(),
      company_name: companyName.trim() || (customerType === 'perorangan' ? 'Perorangan' : customerName.trim()),
      customer_phone: customerPhone.trim() || '-',
      destination_area: shippingCost > 0 ? 'luar_bandung' : 'bandung',
      shipping_address: shippingAddress.trim() || 'Bandung',
      shipping_method: shippingCost > 0 ? 'EKSPEDISI / KURIR' : 'DIRECT BANDUNG',
      shipping_cost: Number(shippingCost || 0),
      payment_method: dbPaymentMethod,
      items: items,
      subtotal: subtotal,
      total_amount: totalAmount,
      status: status,
      due_date: paymentTerm === 'transfer' && customNetDays === 0 ? null : dueDate,
      shipping_date: shippingDate,
      created_at: orderDate
    });

    setIsSubmitting(false);

    if (error) {
      alert('Gagal menyimpan transaksi manual: ' + error.message);
    } else {
      alert(`Transaksi ${cleanId} berhasil dicatat!`);
      onSuccess();
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 bg-black/85 z-50 flex justify-center items-center p-4 overflow-y-auto">
      <div className="bg-[#1F1C19] border border-[#C8A97E] w-full max-w-4xl p-6 space-y-6 font-mono text-xs text-[#EFECE6] my-auto max-h-[92vh] overflow-y-auto shadow-2xl">
        <div className="flex justify-between items-center border-b border-[#2E2B27] pb-4">
          <div className="flex items-center space-x-2">
            <FileText className="h-5 w-5 text-[#C8A97E]" />
            <div>
              <h3 className="text-base font-serif text-[#EFECE6]">Buat Penagihan / Order Manual</h3>
              <p className="text-[11px] text-[#8C8479]">Custom pelanggan, tanggal transaksi, termin jatuh tempo, & harga item</p>
            </div>
          </div>
          <button onClick={onClose} className="text-[#8C8479] hover:text-[#EFECE6] cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSaveManualOrder} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-[#181614] p-4 border border-[#2E2B27]">
            <div>
              <label className="block text-[#8C8479] mb-1">Tipe Pelanggan</label>
              <select
                value={customerType}
                onChange={(e) => setCustomerType(e.target.value as 'cafe' | 'perorangan')}
                className="w-full bg-[#1F1C19] border border-[#38332E] p-2 text-[#EFECE6]"
              >
                <option value="cafe">Cafe / Roastery / B2B</option>
                <option value="perorangan">Perorangan / Retail</option>
              </select>
            </div>

            <div>
              <label className="block text-[#8C8479] mb-1">Autofill Mitra (Opsional)</label>
              <select
                value={selectedPreset}
                onChange={(e) => handlePresetCustomer(e.target.value)}
                className="w-full bg-[#1F1C19] border border-[#38332E] p-2 text-[#EFECE6]"
              >
                <option value="">-- Custom Pelanggan Baru --</option>
                {resellers.map(r => (
                  <option key={r.username} value={r.username}>
                    {r.companyName} ({r.username})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[#8C8479] mb-1">No. Invoice / Order</label>
              <input
                type="text"
                required
                value={invoiceNo}
                onChange={(e) => setInvoiceNo(e.target.value)}
                className="w-full bg-[#1F1C19] border border-[#38332E] p-2 text-[#C8A97E] font-bold"
              />
            </div>

            <div>
              <label className="block text-[#C8A97E] mb-1">Nama Customer / PIC *</label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Ketik bebas nama pemesan..."
                className="w-full bg-[#1F1C19] border border-[#38332E] p-2 text-[#EFECE6]"
              />
            </div>

            <div>
              <label className="block text-[#C8A97E] mb-1">Nama Cafe / Instansi (Custom)</label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Ketik bebas nama cafe / usaha..."
                className="w-full bg-[#1F1C19] border border-[#38332E] p-2 text-[#EFECE6]"
              />
            </div>

            <div>
              <label className="block text-[#8C8479] mb-1">No. WhatsApp</label>
              <input
                type="text"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="08..."
                className="w-full bg-[#1F1C19] border border-[#38332E] p-2 text-[#EFECE6]"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-[#8C8479] mb-1">Alamat Pengiriman</label>
              <input
                type="text"
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="Alamat lengkap pengiriman..."
                className="w-full bg-[#1F1C19] border border-[#38332E] p-2 text-[#EFECE6]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 bg-[#181614] p-4 border border-[#2E2B27]">
            <div>
              <label className="block text-[#C8A97E] mb-1">Tgl Transaksi *</label>
              <input
                type="date"
                required
                value={orderDate}
                onChange={(e) => setOrderDate(e.target.value)}
                className="w-full bg-[#1F1C19] border border-[#38332E] p-2 text-[#EFECE6]"
              />
            </div>

            <div>
              <label className="block text-[#C8A97E] mb-1">Tgl Pengiriman</label>
              <input
                type="date"
                value={shippingDate}
                onChange={(e) => setShippingDate(e.target.value)}
                className="w-full bg-[#1F1C19] border border-[#38332E] p-2 text-[#EFECE6]"
              />
            </div>

            <div>
              <label className="block text-[#C8A97E] mb-1">Syarat Pembayaran</label>
              <select
                value={paymentTerm}
                onChange={(e) => setPaymentTerm(e.target.value as any)}
                className="w-full bg-[#1F1C19] border border-[#38332E] p-2 text-[#EFECE6]"
              >
                <option value="transfer">Cash / Transfer (Net 0)</option>
                <option value="kontra_bon_15">Kontra Bon (Net 15)</option>
                <option value="kontra_bon_30">Kontra Bon (Net 30)</option>
                <option value="custom_net">Custom Hari (Net X)</option>
              </select>
            </div>

            {paymentTerm === 'custom_net' ? (
              <div>
                <label className="block text-[#C8A97E] mb-1">Tempo (Hari)</label>
                <input
                  type="number"
                  min={0}
                  value={customNetDays}
                  onChange={(e) => setCustomNetDays(Number(e.target.value))}
                  className="w-full bg-[#1F1C19] border border-[#38332E] p-2 text-[#EFECE6]"
                />
              </div>
            ) : (
              <div>
                <label className="block text-[#C8A97E] mb-1">Tgl Jatuh Tempo</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full bg-[#1F1C19] border border-[#38332E] p-2 text-rose-300"
                />
              </div>
            )}

            <div>
              <label className="block text-[#C8A97E] mb-1">Status Awal</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="w-full bg-[#1F1C19] border border-[#38332E] p-2 text-[#EFECE6]"
              >
                <option value="Pending Approval">Pending Approval</option>
                <option value="Roasting Process">Roasting Process</option>
                <option value="Ready for Shipping">Ready for Shipping</option>
                <option value="Delivered">Delivered</option>
              </select>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-[#C8A97E] uppercase font-bold">Rincian Produk / Jasa</span>
              <button
                type="button"
                onClick={handleAddRow}
                className="border border-[#C8A97E] text-[#C8A97E] hover:bg-[#C8A97E] hover:text-[#181614] px-3 py-1 flex items-center space-x-1 transition-all cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Baris</span>
              </button>
            </div>

            <div className="border border-[#2E2B27] overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#181614] border-b border-[#2E2B27] text-[10px] text-[#8C8479] uppercase">
                    <th className="p-2.5 w-48">Ambil dari Katalog</th>
                    <th className="p-2.5">Nama Item di Invoice *</th>
                    <th className="p-2.5 w-20 text-center">Qty</th>
                    <th className="p-2.5 w-36 text-right">Harga Satuan (Rp)</th>
                    <th className="p-2.5 w-36 text-right">Jumlah (Rp)</th>
                    <th className="p-2.5 w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2E2B27]">
                  {items.map((row) => (
                    <tr key={row.id} className="bg-[#1F1C19]">
                      <td className="p-2">
                        <select
                          onChange={(e) => handleSelectProductRow(row.id, e.target.value)}
                          className="w-full bg-[#181614] border border-[#38332E] p-1.5 text-[11px] text-[#EFECE6]"
                        >
                          <option value="CUSTOM">-- Ketik Manual --</option>
                          {products.map(p => (
                            <React.Fragment key={p.id}>
                              <option value={`${p.id}::1kg`}>{p.name} (1 Kg)</option>
                              {p.category !== 'Green Beans' && (
                                <option value={`${p.id}::200g`}>{p.name} (200g)</option>
                              )}
                            </React.Fragment>
                          ))}
                        </select>
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          required
                          placeholder="Nama barang / jasa..."
                          value={row.name}
                          onChange={(e) => handleRowChange(row.id, 'name', e.target.value)}
                          className="w-full bg-[#181614] border border-[#38332E] p-1.5 text-[#EFECE6]"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          min={1}
                          required
                          value={row.quantity}
                          onChange={(e) => handleRowChange(row.id, 'quantity', Number(e.target.value))}
                          className="w-full bg-[#181614] border border-[#38332E] p-1.5 text-center text-[#EFECE6]"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          min={0}
                          required
                          value={row.unitPrice}
                          onChange={(e) => handleRowChange(row.id, 'unitPrice', Number(e.target.value))}
                          className="w-full bg-[#181614] border border-[#38332E] p-1.5 text-right text-[#EFECE6]"
                        />
                      </td>
                      <td className="p-2 text-right font-bold text-[#C8A97E]">
                        {row.totalPrice.toLocaleString('id-ID')}
                      </td>
                      <td className="p-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(row.id)}
                          className="text-[#8C8479] hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row justify-between items-end gap-4 pt-4 border-t border-[#2E2B27]">
            <div className="w-full sm:w-64">
              <label className="block text-[#8C8479] mb-1">Ongkos Kirim / Biaya Tambahan (Rp)</label>
              <input
                type="number"
                min={0}
                value={shippingCost}
                onChange={(e) => setShippingCost(Number(e.target.value))}
                className="w-full bg-[#181614] border border-[#38332E] p-2 text-right text-[#EFECE6]"
              />
            </div>

            <div className="w-full sm:w-72 space-y-2 bg-[#181614] p-4 border border-[#2E2B27]">
              <div className="flex justify-between text-[#8C8479]">
                <span>Subtotal:</span>
                <span>Rp {subtotal.toLocaleString('id-ID')}</span>
              </div>
              <div className="flex justify-between text-[#8C8479]">
                <span>Ongkir:</span>
                <span>Rp {Number(shippingCost || 0).toLocaleString('id-ID')}</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-[#C8A97E] border-t border-[#2E2B27] pt-2">
                <span>TOTAL TAGIHAN:</span>
                <span>Rp {totalAmount.toLocaleString('id-ID')}</span>
              </div>
            </div>
          </div>

          <div className="flex justify-end space-x-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="border border-[#38332E] px-5 py-2.5 text-[#8C8479] hover:text-[#EFECE6] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="bg-[#C8A97E] hover:bg-[#b5956a] text-[#181614] font-bold px-6 py-2.5 uppercase tracking-wider cursor-pointer"
            >
              {isSubmitting ? 'Menyimpan...' : 'Simpan & Buat Invoice'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}