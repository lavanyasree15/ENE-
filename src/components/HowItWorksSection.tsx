import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MediaImage } from './MediaImage';

interface HowItWorksSectionProps {
  onStartPlanning: () => void;
  onOpenAuth: () => void;
}

const STEPS = [
  {
    number: 1,
    title: 'Share your requirements',
    description: 'Tell us your event date, budget, location, type of venue, guest count, etc.',
    image: '/src/assets/images/hiw_step1_requirements_clay_1798084025422.jpg',
    overlayText: '',
  },
  {
    number: 2,
    title: 'Get a personalised proposal',
    description: 'Receive curated ivory themes, palette ideas, venue matches, and itemized INR budgets.',
    image: '/src/assets/images/hiw_step2_proposal_board_1798032386438.jpg',
    overlayText: '',
  },
  {
    number: 3,
    title: 'Confirm',
    description: 'Lock your package, customize add-ons, share QR RSVP links, and manage live tasks.',
    image: '/src/assets/images/hiw_step3_calendar_confirm_1798032384832.jpg',
    overlayText: '',
  },
] as const;

function GoldFlourish({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      width="92"
      height="16"
      viewBox="0 0 92 16"
      fill="none"
      aria-hidden="true"
      className={`hidden sm:block shrink-0 ${flip ? 'scale-x-[-1]' : ''}`}
    >
      <path d="M12 8H88" stroke="#C59E5B" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="8" cy="8" r="2.6" fill="#C59E5B" />
      <path d="M15 8C18 4.5 22 4.5 25 8C22 11.5 18 11.5 15 8Z" fill="#C59E5B" opacity="0.72" />
      <path d="M77 8L81 4.5L85 8L81 11.5L77 8Z" stroke="#C59E5B" strokeWidth="1" fill="#FFFDF1" />
    </svg>
  );
}

export function HowItWorksSection({ onStartPlanning, onOpenAuth: _onOpenAuth }: HowItWorksSectionProps) {
  const [activeStep, setActiveStep] = useState<1 | 2 | 3>(1);
  const current = STEPS.find((s) => s.number === activeStep) ?? STEPS[0];

  return (
    <section
      id="how-it-works"
      className="relative overflow-hidden bg-gradient-to-b from-[#FFFFFF] via-[#FFFDF2] to-[#FFF6D6]/85 border-y border-[#1A1614]/8 py-20 lg:py-24"
    >
      <div className="max-w-6xl mx-auto px-6">
        {/* Centered Ornamental Heading matching reference */}
        <div className="text-center mb-14 lg:mb-16">
          <div className="flex items-center justify-center gap-5 sm:gap-7 mb-3">
            <GoldFlourish />
            <h2 className="font-display text-[clamp(2.4rem,4.8vw,3.9rem)] leading-[1.06] font-semibold text-[#1A1614] tracking-tight">
              How it works
            </h2>
            <GoldFlourish flip />
          </div>
          <p className="text-base sm:text-lg text-[#665D58]">
            Book your event experience in 3 easy steps
          </p>
        </div>

        {/* 2-Column Vertical Stepper + Circular 3D Illustration Medallion */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          {/* Left: Vertical 3-Step Dashed Stepper */}
          <div className="lg:col-span-6">
            <div className="relative space-y-9">
              {/* Thin dark vertical dashed connector line */}
              <div
                aria-hidden="true"
                className="absolute left-[21px] top-6 bottom-6 border-l-[1.5px] border-dashed border-[#1A1614]/45"
              />

              {STEPS.map((step) => {
                const isActive = activeStep === step.number;
                return (
                  <button
                    key={step.number}
                    type="button"
                    onClick={() => setActiveStep(step.number)}
                    aria-expanded={isActive}
                    className="relative z-10 w-full text-left flex items-start gap-6 sm:gap-7 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#941C50]/40 rounded-lg py-0.5"
                  >
                    <span
                      className={`w-[42px] h-[42px] rounded-full shrink-0 flex items-center justify-center font-sans text-base font-medium transition-all duration-300 ${
                        isActive
                          ? 'bg-[#941C50] text-white ring-[7px] ring-[#941C50]/20'
                          : 'bg-[#CFCBC7] text-[#5B5551] group-hover:bg-[#BBB5B0]'
                      }`}
                    >
                      {step.number}
                    </span>

                    <div className="pt-0.5">
                      <h3
                        className={`font-display leading-tight transition-all duration-300 ${
                          isActive
                            ? 'text-[1.85rem] sm:text-[2.35rem] font-semibold text-[#1A1614]'
                            : 'text-xl sm:text-[1.45rem] font-medium text-[#7F7975] group-hover:text-[#1A1614]'
                        }`}
                      >
                        {step.title}
                      </h3>

                      <AnimatePresence initial={false}>
                        {isActive && (
                          <motion.p
                            key={`desc-${step.number}`}
                            initial={{ opacity: 0, height: 0, marginTop: 0 }}
                            animate={{ opacity: 1, height: 'auto', marginTop: 14 }}
                            exit={{ opacity: 0, height: 0, marginTop: 0 }}
                            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                            className="text-base sm:text-[1.12rem] text-[#352E2B] leading-relaxed max-w-md overflow-hidden"
                          >
                            {step.description}
                          </motion.p>
                        )}
                      </AnimatePresence>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Circular Butter-Yellow Medallion with real 3D illustrations */}
          <div className="lg:col-span-6 flex items-center justify-center">
            <div className="relative w-[310px] h-[310px] sm:w-[390px] sm:h-[390px] flex items-center justify-center">
              {/* Subtle floral radial accents behind circle */}
              <svg
                viewBox="0 0 420 420"
                className="absolute inset-0 w-full h-full pointer-events-none opacity-40"
                aria-hidden="true"
              >
                {[20, 65, 110, 155, 200, 245, 290, 335].map((deg) => (
                  <path
                    key={deg}
                    d="M210 10 C222 28, 222 40, 210 52 C198 40, 198 28, 210 10 Z"
                    fill="#E7D8B4"
                    transform={`rotate(${deg} 210 210)`}
                  />
                ))}
              </svg>

              {/* Circular Frame */}
              <div className="relative w-[274px] h-[274px] sm:w-[344px] sm:h-[344px] rounded-full bg-[#FEF3C0] border-[1.5px] border-[#C59E5B]/85 overflow-hidden shadow-[0_14px_40px_rgba(26,22,20,0.08)]">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`img-${current.number}`}
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 1.03 }}
                    transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                    className="w-full h-full"
                  >
                    <MediaImage
                      src={current.image}
                      alt={current.title}
                      className={`w-full h-full object-cover object-center ${
                        current.number === 1 ? 'scale-[1.06]' : ''
                      }`}
                      fallbackLabel={current.title}
                    />
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Crisp floating message bubble on Step 1 overlapping the phone */}
              <AnimatePresence>
                {current.overlayText && (
                  <motion.div
                    key="step1-bubble"
                    initial={{ opacity: 0, y: 10, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.96 }}
                    transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute right-[-6px] sm:right-[-18px] top-1/2 -translate-y-1/2 w-[184px] sm:w-[218px] bg-white rounded-xl px-4 py-4 shadow-[0_14px_34px_rgba(26,22,20,0.14)] border border-[#1A1614]/6 text-center z-20"
                  >
                    <p className="text-[13px] sm:text-[15px] font-medium text-[#1A1614] leading-snug">
                      {current.overlayText}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Bottom Centered Action Bar */}
        <div className="mt-16 flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            onClick={onStartPlanning}
            className="px-9 py-4 rounded-xl bg-gradient-to-b from-[#A3215A] to-[#871748] hover:from-[#B52866] hover:to-[#941C50] text-white text-base font-semibold shadow-[0_10px_24px_rgba(148,28,80,0.28)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            Start my event planning
          </button>
        </div>
      </div>
    </section>
  );
}
