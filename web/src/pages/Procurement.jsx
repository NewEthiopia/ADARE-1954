import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { get, post } from '../lib/api.js';

export default function Procurement() {
  const [tenders, setTenders] = useState([]);
  const [settings, setSettings] = useState({});
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ payer_name: '', phone: '', method: 'bank_transfer', provider_ref: '' });
  const [payment, setPayment] = useState(null);
  const [depositSlip, setDepositSlip] = useState(null);
  const [hasReceipt, setHasReceipt] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    document.title = 'Tenders & Procurement — Adare General Hospital';
    get('/procurement').then(d => setTenders(d.tenders)).catch(e => setMessage(e.message));
    get('/settings').then(d => setSettings(d.settings || {})).catch(e => setMessage(e.message));
  }, []);
  const choose = (tender) => {
    setSelected(tender);
    setPayment(null);
    setForm({ payer_name: '', phone: '', method: 'bank_transfer', provider_ref: '' });
    setDepositSlip(null);
    setHasReceipt(false);
    setMessage('');
  };
  const submit = async (event) => {
    event.preventDefault();
    if (form.method === 'bank_transfer' && !settings.bank_account_sidama) {
      setMessage('Bank transfer is unavailable because the hospital bank account is not configured.');
      return;
    }
    if (form.method === 'bank_transfer' && !depositSlip) {
      setMessage('Upload your bank deposit slip to submit a bank-transfer payment.');
      return;
    }
    setBusy(true); setMessage('');
    try {
      const data = await post(`/procurement/${selected.id}/payments`, form);
      setPayment(data.payment); setMessage('Payment submitted. Finance must verify it before the bid document is available.');
      if (form.method === 'bank_transfer') {
        const body = new FormData();
        body.append('phone', form.phone);
        body.append('deposit_slip', depositSlip);
        const receipt = await post(`/procurement/${selected.id}/payments/${data.payment.reference}/deposit-slip`, body);
        setHasReceipt(receipt.payment.has_receipt);
        setMessage('Deposit slip uploaded. Finance must verify the deposit before the bid document is available.');
      }
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  };
  const uploadDepositSlip = async () => {
    if (!selected || !payment || !depositSlip) {
      setMessage('Choose a deposit slip before uploading.');
      return;
    }
    setBusy(true); setMessage('');
    try {
      const body = new FormData();
      body.append('phone', form.phone);
      body.append('deposit_slip', depositSlip);
      const receipt = await post(`/procurement/${selected.id}/payments/${payment.reference}/deposit-slip`, body);
      setHasReceipt(receipt.payment.has_receipt);
      setMessage('Deposit slip uploaded. Finance must verify the deposit before the bid document is available.');
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  };
  const refreshStatus = async () => {
    if (!payment || !selected) return;
    setChecking(true); setMessage('');
    try {
      const result = await get(`/payments/status?reference=${encodeURIComponent(payment.reference)}&phone=${encodeURIComponent(form.phone)}`);
      const listing = await get('/procurement');
      setTenders(listing.tenders);
      const updatedTender = listing.tenders.find(tender => tender.id === selected.id);
      if (updatedTender) setSelected(updatedTender);
      setPayment(result.payment);
      setHasReceipt(result.payment.has_receipt);
      setMessage(result.payment.status === 'SUCCESSFUL'
        ? updatedTender?.released_at
          ? 'Payment verified and document released. Your download is ready.'
          : 'Payment verified. Refresh the page shortly to access the document.'
        : 'Payment is still pending Finance verification.');
    } catch (error) { setMessage(error.message); }
    finally { setChecking(false); }
  };
  const downloadUrl = payment && selected && payment.status === 'SUCCESSFUL' && selected.released_at
    ? `/api/procurement/${selected.id}/download?payment_reference=${encodeURIComponent(payment.reference)}&phone=${encodeURIComponent(form.phone)}` : '';

  return <div className="wrap" style={{ padding: '34px 20px 60px' }}>
    <nav className="crumbs" aria-label="Breadcrumb"><Link to="/">Home</Link> / Tenders &amp; Procurement</nav>
    <div className="sec-head" style={{ marginTop: 10 }}><div><span className="label">Public procurement</span><h2>Tenders &amp; Procurement</h2></div></div>
    <p className="muted" style={{ maxWidth: 720, marginBottom: 24 }}>Tender documents are protected. Pay the listed fee, upload your bank deposit slip for bank transfers, and wait for Finance to verify payment. The document is released to paid buyers after verification.</p>
    {message && <div className="alert info" role="status" style={{ marginBottom: 18 }}>{message}</div>}
    <div className="card-grid">
      {tenders.map(tender => <article className="card" key={tender.id}>
        <span className="tag">{tender.reference}</span>
        <h3 style={{ marginTop: 10 }}>{tender.title}</h3>
        <p className="muted">{tender.description || 'Tender document available for purchase.'}</p>
        <p style={{ marginTop: 12 }}><strong>{tender.price ? `${Number(tender.price).toFixed(2)} ${tender.currency}` : 'Price not set'}</strong></p>
        {tender.deadline && <p className="meta">Deadline: {new Date(tender.deadline).toLocaleString()}</p>}
        <button className="btn btn-primary btn-sm" style={{ marginTop: 14 }} onClick={() => choose(tender)}>Pay &amp; request document</button>
      </article>)}
    </div>
    {!tenders.length && <div className="panel"><p className="muted">No open tenders are available.</p></div>}
    {selected && <div className="modal-back" role="presentation" onClick={event => event.target === event.currentTarget && setSelected(null)}>
      <form className="modal" onSubmit={submit}>
        <h3>Pay for {selected.reference}</h3>
        <p className="muted" style={{ marginBottom: 14 }}>{selected.title} · {Number(selected.price).toFixed(2)} {selected.currency}</p>
      <div className="field"><label htmlFor="buyer-name">Buyer name</label><input id="buyer-name" required disabled={Boolean(payment)} value={form.payer_name} onChange={e => setForm({ ...form, payer_name: e.target.value })} /></div>
      <div className="field"><label htmlFor="buyer-phone">Phone number</label><input id="buyer-phone" required disabled={Boolean(payment)} value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
      <div className="field"><label htmlFor="buyer-method">Payment method</label><select id="buyer-method" disabled={Boolean(payment)} value={form.method} onChange={e => { setForm({ ...form, method: e.target.value }); setDepositSlip(null); }}><option value="bank_transfer">Bank transfer</option><option value="telebirr">Telebirr</option><option value="card">Card</option><option value="cash">Cash</option><option value="other">Other</option></select></div>
      {form.method === 'bank_transfer' && <>
        <div className="alert info">Deposit to <strong>Sidama Bank</strong>, account number <strong className="mono">{settings.bank_account_sidama || 'Bank account not configured'}</strong>. Upload the deposit slip below. Finance must verify the deposit; uploading a slip does not confirm payment.</div>
        <div className="field"><label htmlFor="deposit-slip">Bank deposit slip (PDF, JPEG, or PNG; max 5 MB)</label><input id="deposit-slip" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" disabled={hasReceipt} onChange={e => setDepositSlip(e.target.files?.[0] || null)} /></div>
      </>}
      {form.method !== 'cash' && <div className="field"><label htmlFor="provider-ref">Transaction reference</label><input id="provider-ref" required disabled={Boolean(payment)} value={form.provider_ref} onChange={e => setForm({ ...form, provider_ref: e.target.value })} /></div>}
        {payment && <div className="alert info">Payment reference: <strong className="mono">{payment.reference}</strong><br />Keep this reference and your phone number. The download link appears after verification and release.</div>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {!payment && <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Submitting…' : 'Submit payment'}</button>}
        {payment && form.method === 'bank_transfer' && !hasReceipt && <button type="button" className="btn btn-primary" disabled={busy} onClick={uploadDepositSlip}>{busy ? 'Uploading…' : 'Upload deposit slip'}</button>}
        {payment && <button type="button" className="btn btn-outline" disabled={checking} onClick={refreshStatus}>{checking ? 'Checking…' : 'Check payment / document status'}</button>}
        {downloadUrl && <a className="btn btn-outline" href={downloadUrl}>Download document</a>}
        <button type="button" className="btn btn-ghost" onClick={() => setSelected(null)}>Close</button>
      </div>
      </form>
    </div>}
  </div>;
}
