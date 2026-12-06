import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  MapPin,
  Phone,
  Truck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useFreshKart } from '../context/FreshKartContext';
import {
  canRoleAccessView,
  formatCurrency,
  formatOrderStatusLabel,
  getAllowedNextStatusesForDriver,
} from '../utils/commerce';
import { RoleRestrictedBanner } from './RoleRestrictedBanner';

function playAssignmentBeep() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(784, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    // ignore audio autoplay restriction
  }
}

export const DriverPanelView: React.FC = () => {
  const {
    currentUser,
    orders,
    toggleDriverOnline,
    updateOrderStatusByDriver,
  } = useFreshKart();

  const [muted, setMuted] = useState(false);
  const [acknowledgedIds, setAcknowledgedIds] = useState<string[]>([]);
  const prevAssignedCount = useRef(0);

  const assignedOrders = useMemo(
    () =>
      orders.filter((o) =>
        currentUser?.role === 'super_admin'
          ? Boolean(o.driverId)
          : o.driverId === currentUser?.uid
      ),
    [currentUser?.role, currentUser?.uid, orders]
  );

  const activeDeliveries = assignedOrders.filter((o) =>
    ['assigned', 'ready_for_pickup', 'picked_up', 'out_for_delivery'].includes(o.status)
  );
  const completedDeliveries = assignedOrders.filter((o) => o.status === 'delivered');
  const unacknowledged = assignedOrders.filter(
    (o) => o.status === 'assigned' && !acknowledgedIds.includes(o.id)
  );

  useEffect(() => {
    if (unacknowledged.length > prevAssignedCount.current && !muted) {
      playAssignmentBeep();
    }
    prevAssignedCount.current = unacknowledged.length;
  }, [muted, unacknowledged.length]);

  if (!canRoleAccessView(currentUser?.role ?? null, 'driver')) {
    return <RoleRestrictedBanner requiredRoleLabel="Driver" />;
  }

  const isOnline = Boolean(currentUser?.isOnline);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-12 space-y-6">
      <div className="bg-white border border-stone-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-stone-900">
              Driver Panel · {currentUser?.displayName}
            </h1>
            <p className="text-xs text-stone-500">
              Mobile: {currentUser?.phone || 'On file'} · Availability:{' '}
              <strong className={isOnline ? 'text-emerald-700' : 'text-stone-600'}>
                {isOnline ? 'Online' : 'Offline'}
              </strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Unmute assignment alerts' : 'Mute assignment alerts'}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-300 text-xs font-medium text-stone-700 hover:bg-stone-50"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            {muted ? 'Alert Muted' : 'Sound On'}
          </button>

          <button
            type="button"
            onClick={() => void toggleDriverOnline(!isOnline)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
              isOnline
                ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                : 'bg-stone-200 text-stone-800 hover:bg-stone-300'
            }`}
          >
            {isOnline ? 'Go Offline' : 'Go Online'}
          </button>
        </div>
      </div>

      {/* New Assignment Visible Alert */}
      {unacknowledged.length > 0 && (
        <div
          role="status"
          className="bg-orange-50 border border-orange-300 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <Bell className="w-5 h-5 text-orange-700 shrink-0" />
            <div className="text-xs sm:text-sm text-orange-950">
              <strong>New Delivery Assignment ({unacknowledged.length})</strong> — Acknowledge to
              begin pickup for {unacknowledged[0].orderNumber}.
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              setAcknowledgedIds((prev) => [
                ...prev,
                ...unacknowledged.map((o) => o.id),
              ])
            }
            className="px-3.5 py-2 rounded-xl bg-orange-600 text-white text-xs font-semibold hover:bg-orange-700"
          >
            Acknowledge Assignment
          </button>
        </div>
      )}

      {/* Driver Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-stone-200 rounded-2xl p-4">
          <p className="text-xs text-stone-500">Assigned Orders</p>
          <p className="text-2xl font-bold text-stone-900 tabular-nums mt-1">
            {assignedOrders.length}
          </p>
        </div>
        <div className="bg-white border border-stone-200 rounded-2xl p-4">
          <p className="text-xs text-stone-500">Active Deliveries</p>
          <p className="text-2xl font-bold text-orange-700 tabular-nums mt-1">
            {activeDeliveries.length}
          </p>
        </div>
        <div className="bg-white border border-stone-200 rounded-2xl p-4">
          <p className="text-xs text-stone-500">Completed Deliveries</p>
          <p className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
            {completedDeliveries.length}
          </p>
        </div>
        <div className="bg-white border border-stone-200 rounded-2xl p-4">
          <p className="text-xs text-stone-500">Today&apos;s COD Collected</p>
          <p className="text-2xl font-bold text-stone-900 tabular-nums mt-1">
            {formatCurrency(
              completedDeliveries.reduce((sum, o) => sum + o.total, 0)
            )}
          </p>
        </div>
      </div>

      {/* Assigned Delivery Jobs */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-stone-900">
          Assigned Delivery Jobs ({assignedOrders.length})
        </h2>

        {assignedOrders.length === 0 ? (
          <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-sm text-stone-600">
            No delivery jobs assigned to you yet. Stay Online to receive assignments from Admin.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {assignedOrders.map((order) => {
              const nextStatuses = getAllowedNextStatusesForDriver(order.status);
              return (
                <div
                  key={order.id}
                  className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-sm font-bold text-stone-900">
                        <span className="font-mono">{order.orderNumber}</span>
                        <span>·</span>
                        <span className="text-emerald-800">
                          {formatOrderStatusLabel(order.status)}
                        </span>
                      </div>
                      <p className="text-xs text-stone-600 mt-1">
                        Customer: <strong>{order.customerName}</strong>
                      </p>
                      <p className="text-xs text-stone-600 flex items-center gap-1 mt-0.5">
                        <Phone className="w-3 h-3 text-emerald-700" />
                        <span>{order.customerPhone}</span>
                      </p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="text-base font-bold text-stone-900">
                        {formatCurrency(order.total)}
                      </p>
                      <p className="text-xs font-medium text-orange-700">
                        Collect COD ({order.codCollectionStatus})
                      </p>
                    </div>
                  </div>

                  {/* Strictly Two-Field Delivery Address */}
                  <div className="p-3 rounded-xl bg-stone-50 border border-stone-200/80 text-xs flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-stone-900">
                        House Number: {order.houseNumber}
                      </p>
                      <p className="text-stone-700">Village: {order.village}</p>
                    </div>
                  </div>

                  <div className="text-xs text-stone-600 space-y-1">
                    {order.items.map((item) => (
                      <p key={item.productId}>
                        • {item.title} × {item.quantity} ({item.unit})
                      </p>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-stone-100 flex flex-wrap gap-2">
                    {order.status === 'assigned' && !acknowledgedIds.includes(order.id) && (
                      <button
                        type="button"
                        onClick={() => setAcknowledgedIds((prev) => [...prev, order.id])}
                        className="px-3.5 py-2 rounded-xl bg-orange-600 text-white text-xs font-semibold hover:bg-orange-700"
                      >
                        Accept Assignment
                      </button>
                    )}

                    {nextStatuses.map((next) => (
                      <button
                        key={next}
                        type="button"
                        onClick={() =>
                          void updateOrderStatusByDriver(
                            order.id,
                            next,
                            next === 'delivered' ? 'collected' : undefined
                          )
                        }
                        className="px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                      >
                        {next === 'delivered'
                          ? 'Mark Delivered & Collect COD'
                          : `Mark ${formatOrderStatusLabel(next)}`}
                      </button>
                    ))}

                    {order.status === 'delivered' && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" />
                        Delivered · Cash Collected
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
};
