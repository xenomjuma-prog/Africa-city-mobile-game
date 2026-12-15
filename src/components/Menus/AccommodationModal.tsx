import React, { useState } from 'react';
import { Building2, Check, Eye, Home, Lock, MapPin, ShieldAlert, X } from 'lucide-react';
import { HOUSING_CATALOG } from '../../game/economy/HousingCatalog';
import type { HousingPropertyDef, HousingState } from '../../game/types';

interface AccommodationModalProps {
  currency: number;
  housing: HousingState;
  isMissionRequired: boolean;
  onInspectProperty: (propertyId: string) => void;
  onRentProperty: (propertyId: string) => { ok: boolean; message: string; property?: HousingPropertyDef };
  onEnterRentedHome?: (propertyId: string) => void;
  onClose: () => void;
}

export const AccommodationModal: React.FC<AccommodationModalProps> = ({
  currency,
  housing,
  isMissionRequired,
  onInspectProperty,
  onRentProperty,
  onEnterRentedHome,
  onClose,
}) => {
  const [inspectedCardId, setInspectedCardId] = useState<string | null>(
    housing.rentedHomeId || HOUSING_CATALOG[0].id
  );
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const handleToggleInspect = (prop: HousingPropertyDef) => {
    onInspectProperty(prop.id);
    setInspectedCardId((prev) => (prev === prop.id ? null : prop.id));
  };

  const handleRent = (prop: HousingPropertyDef) => {
    const res = onRentProperty(prop.id);
    setNotice({ ok: res.ok, text: res.message });
  };

  const activeHome = HOUSING_CATALOG.find((h) => h.id === housing.rentedHomeId) || null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-3 sm:p-6"
      role="dialog"
      aria-label="Mji Mkuu Housing Finder"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-white/15 bg-[#12171f] text-[#f4f1ea] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4 bg-[#0d1117]">
          <div>
            <div className="text-[11px] uppercase tracking-[0.22em] text-[#f3b444] font-semibold">
              Kilimani &amp; Central Station Housing Board
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-wide">
              Juma’s First Home in Mji Mkuu
            </h2>
            <p className="text-xs text-white/65 mt-0.5">
              {isMissionRequired && !activeHome
                ? 'Choose and rent an affordable room before meeting Malik. Unaffordable apartments remain locked.'
                : 'Inspect available apartments, compare rent, or return to your primary residence.'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-amber-400/35 bg-amber-500/10 px-3.5 py-2 text-right">
              <div className="text-[10px] uppercase tracking-wider text-amber-300/80 font-semibold">
                Available Money
              </div>
              <div className="font-mono-num text-base font-bold text-[#f3b444]">
                KSh {currency.toLocaleString()}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Housing Finder"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/80 hover:bg-white/12 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Inline Status Notice */}
        {notice && (
          <div
            className={`px-5 py-2 text-xs font-medium border-b ${
              notice.ok
                ? 'bg-[#173324] border-[#2f7d4f] text-emerald-100'
                : 'bg-red-950/70 border-red-400/40 text-red-100'
            }`}
          >
            {notice.text}
          </div>
        )}

        {/* Property Cards */}
        <div className="flex-1 overflow-y-auto custom-scroll p-4 sm:p-5 space-y-3">
          <div className="grid gap-3.5 md:grid-cols-2">
            {HOUSING_CATALOG.map((prop) => {
              const isCurrent = housing.rentedHomeId === prop.id;
              const isPaid = housing.paidHomeIds.includes(prop.id);
              const isAffordable = isPaid || currency >= prop.monthlyRentKsh;
              const isInspected = inspectedCardId === prop.id;
              const hasBeenInspected = housing.inspectedHomeIds.includes(prop.id);

              return (
                <div
                  key={prop.id}
                  className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                    isCurrent
                      ? 'border-emerald-400/75 bg-emerald-950/20'
                      : isAffordable
                      ? 'border-white/15 bg-white/[0.03] hover:border-amber-400/50'
                      : 'border-white/10 bg-black/35 opacity-80'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300/90">
                          <Building2 className="h-3.5 w-3.5" />
                          <span>{prop.tierLabel}</span>
                          {isCurrent && (
                            <span className="ml-1 inline-flex items-center gap-1 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                              <Check className="h-3 w-3" /> Active Home
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1 font-display text-xl font-bold text-white leading-tight">
                          {prop.name}
                        </h3>
                      </div>

                      <div className="text-right shrink-0">
                        <div
                          className={`font-mono-num text-base font-bold ${
                            isAffordable ? 'text-emerald-300' : 'text-red-300'
                          }`}
                        >
                          KSh {prop.monthlyRentKsh.toLocaleString()}
                        </div>
                        <div className="text-[10px] text-white/55">
                          {isPaid ? 'Paid' : isAffordable ? 'Affordable' : 'Locked · Low Funds'}
                        </div>
                      </div>
                    </div>

                    <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-white/55">
                      <MapPin className="h-3 w-3 text-[#e59a24] shrink-0" />
                      <span>
                        {prop.neighborhood} · {prop.sizeSqm} m²
                      </span>
                    </div>

                    <p className="mt-2.5 text-xs text-white/80 leading-relaxed">
                      {prop.description}
                    </p>

                    {/* Expandable Inspection Details */}
                    {isInspected && (
                      <div className="mt-3 rounded-lg border border-white/10 bg-[#0d1117]/85 p-3 space-y-2 text-xs">
                        <div className="font-semibold text-amber-300">Property Inspection Report</div>
                        <p className="text-[11px] text-white/75 leading-relaxed">
                          {prop.inspectionSummary}
                        </p>
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px] text-emerald-200/90">
                          {prop.amenities.map((a) => (
                            <li key={a} className="flex items-center gap-1.5">
                              <Check className="h-3 w-3 text-emerald-400 shrink-0" />
                              <span>{a}</span>
                            </li>
                          ))}
                        </ul>
                        {prop.tradeoffs.length > 0 && (
                          <div className="pt-1 border-t border-white/10 text-[11px] text-amber-200/80 space-y-0.5">
                            {prop.tradeoffs.map((t) => (
                              <div key={t}>Note: {t}</div>
                            ))}
                          </div>
                        )}
                        {!isAffordable && (
                          <div className="flex items-center gap-1.5 text-[11px] text-red-300 pt-1 border-t border-white/10">
                            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              Need KSh {(prop.monthlyRentKsh - currency).toLocaleString()} more to lease this unit.
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Card Footer Buttons */}
                  <div className="mt-4 flex flex-wrap items-center gap-2 pt-3 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => handleToggleInspect(prop)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-semibold text-white/90 hover:border-amber-400/60 cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5 text-sky-300" />
                      <span>{isInspected ? 'Hide Inspection' : hasBeenInspected ? 'Inspection Notes' : 'Inspect Property'}</span>
                    </button>

                    {isCurrent ? (
                      onEnterRentedHome && (
                        <button
                          type="button"
                          onClick={() => onEnterRentedHome(prop.id)}
                          className="flex-1 inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 text-xs font-bold text-white cursor-pointer"
                        >
                          <Home className="h-3.5 w-3.5" />
                          <span>Step Inside Home</span>
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        disabled={!isAffordable}
                        aria-disabled={!isAffordable}
                        onClick={() => handleRent(prop)}
                        className={`flex-1 inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors ${
                          isAffordable
                            ? 'bg-[#e59a24] text-[#0d1117] hover:bg-[#f3b444] cursor-pointer'
                            : 'bg-white/8 text-white/40 border border-white/10 cursor-not-allowed'
                        }`}
                      >
                        {!isAffordable ? (
                          <>
                            <Lock className="h-3.5 w-3.5" />
                            <span>
                              Need KSh {(prop.monthlyRentKsh - currency).toLocaleString()} More
                            </span>
                          </>
                        ) : isPaid ? (
                          <>
                            <Home className="h-3.5 w-3.5" />
                            <span>Move Back In (Paid)</span>
                          </>
                        ) : (
                          <>
                            <Home className="h-3.5 w-3.5" />
                            <span>Rent Room · KSh {prop.monthlyRentKsh.toLocaleString()}</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0d1117] px-5 py-3 text-xs">
          <div className="text-white/65">
            {activeHome
              ? `Current Residence: ${activeHome.name} (${activeHome.neighborhood})`
              : 'Earn more money later through missions to upgrade into larger Kilimani apartments.'}
          </div>
          <div className="flex items-center gap-2">
            {activeHome && onEnterRentedHome && (
              <button
                type="button"
                onClick={() => onEnterRentedHome(activeHome.id)}
                className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                Go Inside {activeHome.name}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              {activeHome ? 'Continue Mission' : 'Decide Later'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
