import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  LogOut,
  MapPin,
  Package,
  Phone,
  Plus,
  RotateCcw,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { useFreshKart } from '../context/FreshKartContext';
import {
  canCustomerRequestCancellation,
  formatCurrency,
  formatOrderStatusLabel,
} from '../utils/commerce';

export const CustomerAccountView: React.FC = () => {
  const {
    authReady,
    navigate,
    currentUser,
    addresses,
    orders,
    settings,
    signOutUser,
    updateCurrentProfile,
    saveAddress,
    deleteAddress,
    reorderFromOrder,
    requestOrderCancellation,
    showToast,
  } = useFreshKart();

  const [nameInput, setNameInput] = useState(currentUser?.displayName || '');
  const [phoneInput, setPhoneInput] = useState(currentUser?.phone || '');
  const [addrLabel, setAddrLabel] = useState('Home');
  const [houseNumber, setHouseNumber] = useState('');
  const [village, setVillage] = useState('');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);

  useEffect(() => {
    setNameInput(currentUser?.displayName || '');
    setPhoneInput(currentUser?.phone || '');
  }, [currentUser?.uid, currentUser?.displayName, currentUser?.phone]);

  const userAddresses = useMemo(
    () => addresses.filter((a) => a.userId === currentUser?.uid),
    [addresses, currentUser?.uid]
  );

  const userOrders = useMemo(
    () => orders.filter((o) => o.customerId === currentUser?.uid),
    [currentUser?.uid, orders]
  );

  if (!authReady) {
    return (
      <main className="max-w-xl mx-auto px-4 py-14 text-center text-sm text-stone-600">
        Restoring your FreshKart session...
      </main>
    );
  }

  if (!currentUser) {
    return (
      <main className="max-w-xl mx-auto px-4 py-14 text-center space-y-4">
        <h1 className="text-2xl font-bold text-stone-900">Sign in to manage your FreshKart account</h1>
        <p className="text-sm text-stone-600">
          View your saved House Number & Village addresses, order timelines, and reorder groceries.
        </p>
        <button
          type="button"
          onClick={() => navigate('login')}
          className="px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800"
        >
          Go to Sign In
        </button>
      </main>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) {
      showToast('Name is required.', 'error');
      return;
    }
    await updateCurrentProfile({ displayName: nameInput, phone: phoneInput });
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!houseNumber.trim() || !village.trim()) {
      showToast('Both House Number and Village are required.', 'error');
      return;
    }
    await saveAddress({
      label: addrLabel || 'Home',
      houseNumber,
      village,
      isDefault: userAddresses.length === 0,
    });
    setHouseNumber('');
    setVillage('');
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 pb-24 md:pb-12 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-stone-900">My Account</h1>
          <p className="text-sm text-stone-600 mt-0.5">
            Signed in as {currentUser.displayName} ({currentUser.role.replace('_', ' ')})
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Profile & Saved Addresses */}
        <div className="lg:col-span-5 space-y-6">
          <form
            onSubmit={handleSaveProfile}
            className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4"
          >
            <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
              <UserIcon className="w-4 h-4 text-emerald-700" />
              Profile Details
            </h2>
            <div>
              <label htmlFor="profile-name" className="block text-xs font-medium text-stone-600 mb-1">
                Full Name
              </label>
              <input
                id="profile-name"
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-emerald-700"
              />
            </div>
            <div>
              <label htmlFor="profile-phone" className="block text-xs font-medium text-stone-600 mb-1">
                Mobile Number
              </label>
              <input
                id="profile-phone"
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-stone-300 text-sm tabular-nums focus:outline-none focus:border-emerald-700"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
            >
              Save Profile
            </button>
          </form>

          <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-emerald-700" />
              Saved Addresses (House Number & Village)
            </h2>

            {userAddresses.length === 0 ? (
              <p className="text-xs text-stone-500">No saved addresses yet.</p>
            ) : (
              <div className="space-y-2">
                {userAddresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-stone-50 border border-stone-200/80"
                  >
                    <div className="text-xs">
                      <p className="font-semibold text-stone-900">{addr.label}</p>
                      <p className="text-stone-600">
                        House: {addr.houseNumber} · Village: {addr.village}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteAddress(addr.id)}
                      aria-label={`Delete address ${addr.label}`}
                      className="p-2 text-stone-400 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleAddAddress} className="pt-3 border-t border-stone-100 space-y-3">
              <p className="text-xs font-semibold text-stone-700">Add New Address</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label htmlFor="addr-label" className="sr-only">Label</label>
                  <input
                    id="addr-label"
                    type="text"
                    value={addrLabel}
                    onChange={(e) => setAddrLabel(e.target.value)}
                    placeholder="Label (Home)"
                    className="w-full h-10 px-3 rounded-xl border border-stone-300 text-xs focus:outline-none focus:border-emerald-700"
                  />
                </div>
                <div>
                  <label htmlFor="addr-house" className="sr-only">House Number</label>
                  <input
                    id="addr-house"
                    type="text"
                    value={houseNumber}
                    onChange={(e) => setHouseNumber(e.target.value)}
                    placeholder="House Number"
                    className="w-full h-10 px-3 rounded-xl border border-stone-300 text-xs focus:outline-none focus:border-emerald-700"
                  />
                </div>
                <div>
                  <label htmlFor="addr-village" className="sr-only">Village</label>
                  <input
                    id="addr-village"
                    type="text"
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    placeholder="Village"
                    className="w-full h-10 px-3 rounded-xl border border-stone-300 text-xs focus:outline-none focus:border-emerald-700"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800"
              >
                <Plus className="w-3.5 h-3.5" />
                Save Address
              </button>
            </form>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-xs text-emerald-900 space-y-1">
            <p className="font-semibold flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5" />
              Customer Support
            </p>
            <p>
              Call {settings.supportPhone} or email {settings.supportEmail} for order help.
            </p>
          </div>
        </div>

        {/* Order History & Timelines */}
        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-lg font-bold text-stone-900 flex items-center gap-2">
            <Package className="w-5 h-5 text-emerald-700" />
            Order History ({userOrders.length})
          </h2>

          {userOrders.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-sm text-stone-600">
              You have not placed any Cash on Delivery orders yet.
            </div>
          ) : (
            <div className="space-y-4">
              {userOrders.map((order) => {
                const isExpanded = expandedOrderId === order.id || userOrders[0]?.id === order.id;
                const canCancel = canCustomerRequestCancellation(order);
                return (
                  <div
                    key={order.id}
                    className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2.5 text-sm font-bold text-stone-900">
                          <span className="font-mono">{order.orderNumber}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-800">
                            {formatOrderStatusLabel(order.status)}
                          </span>
                        </div>
                        <p className="text-xs text-stone-500 mt-1">
                          Deliver to: House {order.houseNumber}, {order.village} · COD{' '}
                          {formatCurrency(order.total)} ({order.codCollectionStatus})
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => reorderFromOrder(order)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-semibold hover:bg-emerald-100"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Reorder
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedOrderId(expandedOrderId === order.id ? null : order.id)
                          }
                          className="px-3 py-1.5 rounded-xl border border-stone-200 text-xs font-medium text-stone-700 hover:bg-stone-50"
                        >
                          {isExpanded ? 'Hide Details' : 'View Timeline'}
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="pt-3 border-t border-stone-100 space-y-4">
                        <div className="space-y-1.5 text-xs">
                          {order.items.map((item) => (
                            <div
                              key={item.productId}
                              className="flex justify-between text-stone-700"
                            >
                              <span>
                                {item.title} × {item.quantity} ({item.unit})
                              </span>
                              <span className="tabular-nums font-medium">
                                {formatCurrency(item.lineTotal)}
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="space-y-2">
                          <p className="text-xs font-semibold text-stone-800 flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-emerald-700" />
                            Order Progress Timeline
                          </p>
                          <ol className="space-y-1.5 pl-3 border-l border-emerald-200">
                            {order.timeline.map((step, idx) => (
                              <li key={`${step.timestamp}-${idx}`} className="text-xs text-stone-600 pl-2">
                                <span className="font-semibold text-stone-900">{step.label}</span>
                                <span className="text-stone-400"> · {step.actor}</span>
                              </li>
                            ))}
                          </ol>
                        </div>

                        {canCancel && (
                          <button
                            type="button"
                            onClick={() => void requestOrderCancellation(order.id)}
                            className="px-3.5 py-2 rounded-xl border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50"
                          >
                            Request Cancellation (Before Fulfilment)
                          </button>
                        )}
                        {order.cancellationRequested && (
                          <p className="text-xs text-orange-700 font-medium">
                            Cancellation request submitted to seller & admin.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </main>
  );
};
