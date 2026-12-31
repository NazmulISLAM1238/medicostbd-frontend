import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Calendar, Stethoscope, ShoppingBag } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/hooks/useCart";
import {
  ordersService,
  ORDERS_UPDATED_EVENT,
} from "@/services/orders.service";
import {
  appointmentsService,
  APPOINTMENTS_UPDATED_EVENT,
} from "@/services/appointments.service";
import { PAYMENTS } from "@/lib/constants";
import { formatDate, formatTaka } from "@/lib/utils";
import { startGatewayPayment } from "@/lib/gateway-payment";
import type { Appointment, Order } from "@/types";

const STATUS: Record<Order["status"], readonly [string, string]> = {
  unpaid: ["অপরিশোধিত (Unpaid)", "text-rose-700"],
  placed: ["অপরিশোধিত (Unpaid)", "text-rose-700"],
  verifying: ["অপরিশোধিত (Unpaid)", "text-rose-700"],
  pending_payment: ["অপরিশোধিত (Unpaid)", "text-rose-700"],
  paid: ["পেমেন্ট সম্পন্ন (Paid)", "text-emerald-700"],
  failed: ["অপরিশোধিত (Unpaid)", "text-rose-700"],
};

export default function OrderHistory() {
  const { user } = useAuth();
  const cart = useCart();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<Order[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loadError, setLoadError] = useState("");
  const [retryBusyId, setRetryBusyId] = useState("");
  const [retryError, setRetryError] = useState("");

  async function retryPayment(order: Order) {
    if (retryBusyId) return;
    setRetryBusyId(order.id);
    setRetryError("");
    try {
      await startGatewayPayment(order.id, order.payment);
    } catch (reason) {
      setRetryError(
        reason instanceof Error
          ? reason.message
          : "পেমেন্ট গেটওয়েতে সংযোগ করা যায়নি।"
      );
      setRetryBusyId("");
    }
  }

  useEffect(() => {
    if (!user) return;
    let active = true;

    const load = () => {
      ordersService
        .list()
        .then((o) => {
          if (active) setOrders(o);
        })
        .catch(() => {
          if (active) setLoadError("অর্ডারের তথ্য ডেটাবেস থেকে লোড করা যায়নি।");
        });
      appointmentsService
        .list()
        .then((a) => {
          if (active) setAppointments(a);
        })
        .catch(() => {
          /* appointments are best-effort alongside orders */
        });
    };

    load();
    window.addEventListener(ORDERS_UPDATED_EVENT, load);
    window.addEventListener(APPOINTMENTS_UPDATED_EVENT, load);
    return () => {
      active = false;
      window.removeEventListener(ORDERS_UPDATED_EVENT, load);
      window.removeEventListener(APPOINTMENTS_UPDATED_EVENT, load);
    };
  }, [user]);

  function reorder(o: Order) {
    cart.addMany(o.items.map((i) => ({ id: i.id, qty: i.qty })));
    navigate("/pharmacy");
  }

  return (
    <div className="space-y-7">
      {loadError && (
        <p role="alert" className="card border-rose-200 bg-rose-50 p-3 text-sm font-semibold text-rose-700">
          {loadError}
        </p>
      )}
      {/* Pharmacy Orders Section */}
      <section className="space-y-3.5" aria-label="ওষুধের অর্ডার ইতিহাস">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <ShoppingBag size={17} className="text-brand-600" />
            ওষুধের অর্ডার ইতিহাস
          </h2>
          {orders.length > 0 && (
            <p className="text-xs text-slate-600 tabular-nums">
              মোট অর্ডার <strong>{orders.length}টি</strong> · পরিশোধিত ব্যয়{" "}
              <strong>
                {formatTaka(
                  orders
                    .filter((o) => o.status === "paid")
                    .reduce((s, o) => s + o.total, 0)
                )}
              </strong>
            </p>
          )}
        </div>

        {orders.length === 0 ? (
          <div className="card p-8 text-center">
            <p className="text-sm text-slate-500 mb-4">
              এখনো কোনো ওষুধ অর্ডার করা হয়নি। লগইন অবস্থায় অর্ডার করলে এখানে
              বিস্তারিত জমা থাকবে।
            </p>
            <Link to="/pharmacy" className="btn-primary">
              ফার্মেসিতে যান
            </Link>
          </div>
        ) : (
          <div className="space-y-3.5">
            {orders.map((o) => {
              const statusMeta = STATUS[o.status] ?? STATUS.unpaid;
              return (
                <article key={o.id} className="card p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>{formatDate(o.date)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono font-semibold text-slate-700">
                      অর্ডার #{o.id.slice(0, 8).toUpperCase()}
                    </span>
                    <span
                      className={`ml-auto font-bold ${statusMeta[1]}`}
                    >
                      {statusMeta[0]}
                    </span>
                  </div>

                  <ul className="text-sm divide-y divide-slate-100">
                    {o.items.map((i) => (
                      <li
                        key={i.id}
                        className="py-1.5 flex justify-between gap-2 tabular-nums"
                      >
                        <span className="min-w-0 break-words sm:break-normal">
                          {i.name}{" "}
                          <span className="text-slate-400">× {i.qty}</span>
                        </span>
                        <span className="shrink-0 font-semibold sm:shrink">
                          {formatTaka(i.price * i.qty)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span className="min-w-0 break-words sm:break-normal">
                      পেমেন্ট:{" "}
                      <strong>{PAYMENTS[o.payment]?.label ?? o.payment}</strong>
                      {o.trxId && ` (Ref: ${o.trxId})`}
                    </span>
                    <span className="min-w-0 break-words sm:break-normal">
                      ঠিকানা: {o.address}, {o.district}
                    </span>
                    <strong className="ml-auto text-base text-brand-700 tabular-nums">
                      {formatTaka(o.total)}
                    </strong>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold pt-1">
                    <button
                      type="button"
                      onClick={() => reorder(o)}
                      className="text-brand-700 border border-brand-300 hover:bg-brand-50 rounded-lg px-3 py-1.5 cursor-pointer"
                    >
                      আবার অর্ডার করুন
                    </button>
                    {o.status === "paid" ? (
                      <Link
                        to={`/receipt/${o.id}`}
                        className="btn-secondary text-xs px-3.5 py-1.5"
                      >
                        ডিজিটাল রিসিট দেখুন
                      </Link>
                    ) : o.payment === "cod" ? (
                      <Link
                        to={`/receipt/${o.id}`}
                        className="btn-secondary text-xs px-3.5 py-1.5"
                      >
                        অর্ডারের বিবরণ দেখুন
                      </Link>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => void retryPayment(o)}
                          disabled={retryBusyId === o.id}
                          className="btn-primary text-xs px-3.5 py-1.5 disabled:opacity-60"
                        >
                          {retryBusyId === o.id
                            ? "গেটওয়েতে নিয়ে যাওয়া হচ্ছে…"
                            : "পেমেন্ট সম্পন্ন করুন"}
                        </button>
                        <span className="text-[11px] font-normal text-slate-500">
                          (পেমেন্ট সম্পন্ন হলে রিসিট জেনারেট হবে)
                        </span>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {retryError && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          {retryError}
        </p>
      )}

      {/* Doctor Serial Bookings Section */}
      {appointments.length > 0 && (
        <section className="space-y-3.5" aria-label="ডাক্তার সিরিয়াল বুকিং ইতিহাস">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Stethoscope size={17} className="text-brand-600" />
            ডাক্তার সিরিয়াল বুকিং ({appointments.length})
          </h2>
          <div className="grid sm:grid-cols-2 gap-3.5">
            {appointments.map((a) => (
              <article key={a.id} className="card p-4 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-bold text-brand-700">
                    টোকেন: {a.serialToken}
                  </span>
                  <span className="text-slate-500 flex items-center gap-1">
                    <Calendar size={12} />
                    {formatDate(a.preferredDate)}
                  </span>
                </div>
                <h3 className="font-bold text-slate-900">{a.doctorName}</h3>
                <p className="text-xs text-slate-600">
                  {a.hospitalName} ({a.district})
                </p>
                <p className="text-xs text-slate-500">
                  রোগী: {a.patientName} ({a.patientPhone}) · ভিজিট ফি:{" "}
                  <strong className="tabular-nums">{formatTaka(a.fee)}</strong>
                </p>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
