import React, { useState } from 'react';
import { ChevronDown, HelpCircle, CalendarCheck2 } from 'lucide-react';
import { HOME_GEO_FAQS_2027, SEO_LAST_UPDATED_LABEL } from '../seo/geoContent.ts';

export const HomeGeoFaqSection: React.FC = () => {
  const [openId, setOpenId] = useState<string | null>(HOME_GEO_FAQS_2027[0]?.id || null);

  return (
    <section
      data-testid="home-geo-faq-section"
      aria-labelledby="home-geo-faq-heading"
      className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8"
    >
      <div className="glass-directory-plate rounded-2xl sm:rounded-3xl p-4 sm:p-6 relative">
        <div className="glass-directory-sheen" aria-hidden="true" />

        <div className="relative z-10 space-y-3 sm:space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-white/65">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-[#0D9488] mb-0.5">
                <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Direct Answers for Nepali Students</span>
              </div>
              <h2
                id="home-geo-faq-heading"
                className="text-base sm:text-xl font-extrabold font-display tracking-tight text-[#0B2545] leading-snug"
              >
                Frequently Asked Questions (2027 Admissions)
              </h2>
            </div>

            <span
              data-testid="home-faq-freshness-badge"
              className="inline-flex items-center gap-1.5 self-start sm:self-center px-2.5 py-1 rounded-full text-[10.5px] font-semibold text-slate-600 bg-white/65 backdrop-blur-md border border-white/85 shrink-0"
            >
              <CalendarCheck2 className="w-3 h-3 text-[#0D9488] shrink-0" />
              <span>{SEO_LAST_UPDATED_LABEL}</span>
            </span>
          </div>

          <div className="space-y-2">
            {HOME_GEO_FAQS_2027.map((item) => {
              const isOpen = openId === item.id;
              const panelId = `geo-faq-panel-${item.id}`;
              return (
                <div
                  key={item.id}
                  data-testid={`geo-faq-item-${item.id}`}
                  className="rounded-xl bg-white/60 backdrop-blur-md border border-white/85 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9)] overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenId(isOpen ? null : item.id)}
                    className="w-full px-3.5 sm:px-4 py-3 text-left flex items-center justify-between gap-3 cursor-pointer hover:bg-white/45 transition-colors"
                  >
                    <span className="text-xs sm:text-sm font-bold text-[#0F172A] leading-snug">
                      {item.question}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#0D9488]' : ''
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div
                      id={panelId}
                      data-testid={`geo-faq-answer-${item.id}`}
                      className="px-3.5 sm:px-4 pb-3.5 pt-0.5 text-xs sm:text-[13px] text-slate-700 leading-relaxed border-t border-white/60"
                    >
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
