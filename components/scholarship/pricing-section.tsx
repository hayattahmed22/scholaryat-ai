"use client";

import { Check, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

export type PlanType = "free" | "pro" | "premium";

interface PricingSectionProps {
  currentPlan: PlanType;
  onSelectPlan: (plan: PlanType) => void;
}

const plans = [
  {
    id: "free" as PlanType,
    name: "Free",
    price: "$0",
    period: "forever",
    description: "Get started with basic matching",
    features: ["Up to 5 scholarship matches", "GPA and major read from your documents", "Links to every scholarship"],
    disabledFeatures: ["Add deadline to calendar", "Deadline reminders"],
    matchLimit: 5,
    buttonText: "Current plan",
    popular: false,
  },
  {
    id: "pro" as PlanType,
    name: "Pro",
    price: "$9.99",
    period: "/month",
    description: "For serious scholarship hunters",
    features: [
      "Up to 15 scholarship matches",
      "Add deadline to calendar",
      "Deadline reminders",
      "Better match explanations",
      "Priority matching",
    ],
    disabledFeatures: [],
    matchLimit: 15,
    buttonText: "Upgrade to Pro",
    popular: true,
  },
  {
    id: "premium" as PlanType,
    name: "Premium",
    price: "$14.99",
    period: "/month",
    description: "Every opportunity, tracked",
    features: [
      "30+ scholarship matches",
      "Add deadline to calendar",
      "Deadline reminders",
      "Application tracking",
      "Early access to new scholarships",
      "1-on-1 support",
    ],
    disabledFeatures: [],
    matchLimit: 30,
    buttonText: "Go Premium",
    popular: false,
  },
];

export function getPlanLimit(plan: PlanType): number {
  const planData = plans.find((p) => p.id === plan);
  return planData?.matchLimit || 5;
}

export function PricingSection({ currentPlan, onSelectPlan }: PricingSectionProps) {
  return (
    <section className="border-b border-rule py-16">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-ink-3">Plans</p>
        <h2 className="mt-3 font-display text-4xl font-medium tracking-tight text-ink">
          Pick how many matches you want to see
        </h2>

        <div className="mt-10 grid gap-5 lg:grid-cols-3">
          {plans.map((plan, i) => {
            const isCurrentPlan = currentPlan === plan.id;

            return (
              <div
                key={plan.id}
                className={cn(
                  "rise relative flex flex-col rounded-2xl border bg-sheet p-7 transition-shadow",
                  plan.popular ? "border-ink shadow-[0_24px_50px_-30px_rgba(29,27,22,0.6)]" : "border-rule",
                  isCurrentPlan && "ring-2 ring-marigold"
                )}
                style={{ ["--i" as string]: i }}
              >
                {plan.popular && (
                  <span className="absolute -top-3 left-7 rounded-full bg-marigold px-3 py-1 font-mono text-[11px] font-medium text-ink">
                    Most popular
                  </span>
                )}

                <h3 className="font-display text-2xl font-medium text-ink">{plan.name}</h3>
                <p className="mt-1 text-sm text-ink-3">{plan.description}</p>

                <div className="mt-5 flex items-baseline gap-1">
                  <span className="font-display text-5xl font-medium text-ink">{plan.price}</span>
                  <span className="font-mono text-sm text-ink-3">{plan.period}</span>
                </div>

                <ul className="mt-6 flex-1 space-y-2.5 border-t border-rule pt-5">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2 text-sm text-ink">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-moss" />
                      {feature}
                    </li>
                  ))}
                  {plan.disabledFeatures.map((feature) => (
                    <li key={feature} className="flex items-start gap-2 text-sm text-ink-3 line-through">
                      <Minus className="mt-0.5 h-4 w-4 shrink-0" />
                      {feature}
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => onSelectPlan(plan.id)}
                  disabled={isCurrentPlan}
                  className={cn(
                    "mt-7 w-full rounded-full px-5 py-3 text-sm font-medium transition-colors disabled:cursor-default",
                    isCurrentPlan
                      ? "border border-rule text-ink-3"
                      : plan.popular
                        ? "bg-ink text-sheet hover:bg-ink-2"
                        : "border border-ink text-ink hover:bg-ink hover:text-sheet"
                  )}
                >
                  {isCurrentPlan ? "Current plan" : plan.buttonText}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
