import { type FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Trash2 } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { apiRequest, formatINR } from '../lib/api';
import type { OrderRecord, UserProfile } from '../lib/types';

export function CartPage() {
  const {
    user,
    cart,
    openAuthModal,
    updateCartQty,
    removeFromCart,
    refreshCart,
    refreshMe,
    showToast,
  } = useApp();

  const [fullName, setFullName] = useState(user?.name || '');
  const [phone, setPhone] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState(user?.location || 'Bengaluru');
  const [stateName, setStateName] = useState('Karnataka');
  const [postalCode, setPostalCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'cod'>('razorpay');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  const shippingFee = cart.subtotal === 0 || cart.subtotal >= 799 ? 0 : 60;
  const grandTotal = cart.subtotal + shippingFee;

  async function handleCheckout(e: FormEvent) {
    e.preventDefault();
    if (!user) {
      openAuthModal('login');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<{ order: OrderRecord; user: UserProfile }>(
        '/api/orders/checkout',
        {
          method: 'POST',
          body: JSON.stringify({
            shippingAddress: {
              fullName: fullName || user.name,
              phone,
              street,
              city,
              state: stateName,
              postalCode,
            },
            paymentMethod,
          }),
        },
      );
      setConfirmedOrder(res.order);
      await refreshCart();
      await refreshMe();
      showToast(
        res.order.ecoPointsEarnedBuyer > 0
          ? `Order ${res.order.orderNumber} confirmed! +${res.order.ecoPointsEarnedBuyer} Eco Points earned.`
          : `Order ${res.order.orderNumber} placed!`,
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Checkout failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  if (!user) {
    return (
      <div className="max-w-[760px] mx-auto px-4 sm:px-6 py-20 text-center">
        <h1 className="font-display text-3xl font-semibold text-[#16231B]">Shopping Cart</h1>
        <p className="text-sm text-[#4A5D50] mt-2">
          Sign in to manage your cart, complete orders, and collect verified Eco Points.
        </p>
        <button
          type="button"
          onClick={() => openAuthModal('login')}
          className="mt-6 px-6 py-2.5 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#14472D] rounded-lg"
        >
          Sign In to Continue
        </button>
      </div>
    );
  }

  if (confirmedOrder) {
    return (
      <div className="max-w-[760px] mx-auto px-4 sm:px-6 py-16 animate-soft-in">
        <div className="bg-white rounded-xl border border-[#E2E8DF] p-8 sm:p-10 text-center">
          <CheckCircle2 className="w-12 h-12 text-[#1B5E3C] mx-auto mb-4 stroke-[1.5]" />
          <h1 className="font-display text-3xl font-semibold text-[#16231B]">
            Order {confirmedOrder.orderNumber} Confirmed
          </h1>
          <p className="text-sm text-[#4A5D50] mt-2 max-w-md mx-auto">
            {confirmedOrder.paymentStatus === 'paid'
              ? `Payment verified. +${confirmedOrder.ecoPointsEarnedBuyer} Eco Points have been credited to your account.`
              : 'Cash on Delivery order placed. Eco Points will be credited automatically once the order is marked delivered.'}
          </p>

          <div className="mt-8 text-left border-t border-b border-[#E2E8DF] py-5 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-[#4A5D50]">Status</span>
              <span className="font-semibold text-[#16231B] capitalize">
                {confirmedOrder.orderStatus}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#4A5D50]">Payment</span>
              <span className="font-semibold text-[#16231B] uppercase">
                {confirmedOrder.paymentMethod === 'razorpay' ? 'Razorpay (Preview)' : 'Cash on Delivery'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#4A5D50]">Total Paid</span>
              <span className="font-mono font-semibold text-[#16231B] tabular-nums">
                {formatINR(confirmedOrder.total)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 mt-8">
            <Link
              to="/dashboard"
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#14472D] rounded-lg"
            >
              View Eco Impact Dashboard
            </Link>
            <Link
              to="/crafts"
              className="px-5 py-2.5 text-sm font-semibold text-[#16231B] border border-[#E2E8DF] rounded-lg"
            >
              Continue Exploring
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 animate-soft-in">
      <div className="pb-6 border-b border-[#E2E8DF]">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#16231B]">
          Cart & Checkout
        </h1>
        <p className="text-sm text-[#4A5D50] mt-1.5">
          Free shipping on orders above ₹799. Zero-plastic kraft packaging included.
        </p>
      </div>

      {cart.items.length === 0 ? (
        <div className="py-20 text-center bg-white rounded-xl border border-[#E2E8DF] mt-8">
          <p className="text-base font-medium text-[#16231B]">Your cart is currently empty.</p>
          <div className="flex items-center justify-center gap-3 mt-5">
            <Link
              to="/crafts"
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1B5E3C] rounded-lg"
            >
              Explore Crafts
            </Link>
            <Link
              to="/waste"
              className="px-5 py-2.5 text-sm font-semibold text-[#16231B] border border-[#E2E8DF] rounded-lg"
            >
              Browse Waste Lots
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 mt-8">
          {/* Items List */}
          <div className="lg:col-span-7 divide-y divide-[#E2E8DF] border-y border-[#E2E8DF] h-fit">
            {cart.items.map((item) => (
              <div key={`${item.itemType}-${item.itemId}`} className="py-5 flex gap-4 sm:gap-5">
                <div className="w-24 h-20 rounded-lg overflow-hidden bg-[#F1F5F0] border border-[#E2E8DF] shrink-0">
                  <SafeImage
                    src={item.imageUrl}
                    alt={item.title}
                    className="w-full h-full object-cover"
                    fallbackLabel={item.category}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-[#4A5D50]">
                    {item.itemType === 'craft' ? 'Handmade Craft' : 'Recyclable Waste Lot'} ·{' '}
                    {item.category}
                  </div>
                  <div className="text-sm sm:text-base font-semibold text-[#16231B] truncate mt-0.5">
                    {item.title}
                  </div>
                  <div className="text-xs text-[#4A5D50] mt-0.5">
                    Seller: {item.sellerName} · {item.weightKg} kg
                  </div>

                  <div className="flex items-center justify-between mt-3">
                    <div className="flex items-center gap-3">
                      {item.itemType === 'craft' ? (
                        <div className="flex items-center border border-[#E2E8DF] rounded-md bg-white">
                          <button
                            type="button"
                            onClick={() =>
                              void updateCartQty(item.itemType, item.itemId, item.quantity - 1)
                            }
                            className="px-2.5 py-1 text-sm font-semibold hover:bg-[#F1F5F0]"
                            aria-label="Decrease quantity"
                          >
                            −
                          </button>
                          <span className="px-2.5 text-xs font-mono tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              void updateCartQty(item.itemType, item.itemId, item.quantity + 1)
                            }
                            className="px-2.5 py-1 text-sm font-semibold hover:bg-[#F1F5F0]"
                            aria-label="Increase quantity"
                          >
                            +
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-[#4A5D50]">Single bulk lot</span>
                      )}

                      <button
                        type="button"
                        onClick={() => void removeFromCart(item.itemType, item.itemId)}
                        className="inline-flex items-center gap-1 text-xs text-[#4A5D50] hover:text-red-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove
                      </button>
                    </div>

                    <span className="font-mono text-sm font-semibold text-[#16231B] tabular-nums">
                      {formatINR(item.lineTotal)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Checkout Form */}
          <form
            onSubmit={handleCheckout}
            className="lg:col-span-5 bg-white rounded-xl border border-[#E2E8DF] p-6 space-y-5 h-fit"
          >
            <h2 className="font-display text-xl font-semibold text-[#16231B]">
              Shipping & Payment
            </h2>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#4A5D50] mb-1">Full Name</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={user.name}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8DF] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A5D50] mb-1">Phone</label>
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98400 00000"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8DF] rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A5D50] mb-1">Street Address</label>
                <input
                  required
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder="House/Flat no., Street, Landmark"
                  className="w-full px-3 py-2 text-sm border border-[#E2E8DF] rounded-lg"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-medium text-[#4A5D50] mb-1">City</label>
                  <input
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8DF] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A5D50] mb-1">State</label>
                  <input
                    required
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8DF] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A5D50] mb-1">PIN Code</label>
                  <input
                    required
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="560038"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8DF] rounded-lg font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <div className="text-xs font-medium text-[#4A5D50]">Payment Method</div>
              <label className="flex items-start gap-2.5 p-3 rounded-lg border border-[#E2E8DF] cursor-pointer hover:bg-[#FAFBF9]">
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'razorpay'}
                  onChange={() => setPaymentMethod('razorpay')}
                  className="mt-1 accent-[#1B5E3C]"
                />
                <div className="text-xs">
                  <div className="font-semibold text-[#16231B]">Razorpay UPI / Card (Preview Mode)</div>
                  <div className="text-[#4A5D50] mt-0.5">
                    Completes immediately in preview and credits Eco Points.
                  </div>
                </div>
              </label>
              <label className="flex items-start gap-2.5 p-3 rounded-lg border border-[#E2E8DF] cursor-pointer hover:bg-[#FAFBF9]">
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'cod'}
                  onChange={() => setPaymentMethod('cod')}
                  className="mt-1 accent-[#1B5E3C]"
                />
                <div className="text-xs">
                  <div className="font-semibold text-[#16231B]">Cash on Delivery</div>
                  <div className="text-[#4A5D50] mt-0.5">
                    Eco Points credit after delivery confirmation.
                  </div>
                </div>
              </label>
            </div>

            <div className="pt-4 border-t border-[#E2E8DF] space-y-2 text-sm">
              <div className="flex justify-between text-[#4A5D50]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatINR(cart.subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#4A5D50]">
                <span>Eco Shipping</span>
                <span className="font-mono tabular-nums">
                  {shippingFee === 0 ? 'Free' : formatINR(shippingFee)}
                </span>
              </div>
              <div className="flex justify-between text-[#1B5E3C] text-xs pt-1">
                <span>Estimated Eco Reward</span>
                <span className="font-mono font-semibold tabular-nums">
                  +{cart.estimatedEcoPoints} Eco Points
                </span>
              </div>
              <div className="flex justify-between font-semibold text-[#16231B] text-base pt-3 border-t border-[#F1F5F0]">
                <span>Total</span>
                <span className="font-mono tabular-nums">{formatINR(grandTotal)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#14472D] rounded-lg transition-colors disabled:opacity-60"
            >
              {submitting ? 'Processing Order...' : `Place Order · ${formatINR(grandTotal)}`}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
