"use client";

import { Accordion } from "radix-ui";
import { ChevronDown } from "lucide-react";

const QA = [
  { q: "Do I need technical skills?", a: "No. SAPOK TECH sets up your store, and you manage everything (products, orders, delivery and design) from a simple dashboard." },
  { q: "Who receives the money when a customer pays?", a: "You do. You connect your own Paystack account, and customer payments settle directly to you. SAPOK only charges your plan subscription and takes no commission on sales." },
  { q: "What will my store address be?", a: "Your store gets its own address like yourbusiness.sapoktech.xyz. If you ever change the name, the old address keeps redirecting to the new one." },
  { q: "Can I change my template later?", a: "Yes. Switching templates only changes how your store looks. Your products, orders, customers and settings stay exactly as they are." },
  { q: "What happens if my subscription lapses?", a: "You get a grace period to renew while your store stays online. If it expires, your storefront goes offline but your data is never deleted. Renew any time to go back live." },
  { q: "Can my staff help run the store?", a: "Yes. Invite team members with roles like Order Manager, Inventory Manager or Customer Support, each seeing only what they need." },
  { q: "How do deliveries work?", a: "Set delivery fees by state and city, offer store pickup, assign your own riders, and give customers a tracking link that updates as their order moves." },
];

export function Faq() {
  return (
    <Accordion.Root type="single" collapsible className="divide-y divide-line rounded-xl border border-line bg-canvas">
      {QA.map((item, i) => (
        <Accordion.Item key={i} value={`q${i}`}>
          <Accordion.Header>
            <Accordion.Trigger className="group flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-medium text-ink outline-none hover:bg-surface-2/60 focus-visible:bg-surface-2">
              {item.q}
              <ChevronDown className="size-4 shrink-0 text-muted transition-transform duration-200 group-data-[state=open]:rotate-180" aria-hidden />
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Content className="overflow-hidden px-5 pb-4 text-sm leading-relaxed text-ink-2 data-[state=open]:animate-fade-in">{item.a}</Accordion.Content>
        </Accordion.Item>
      ))}
    </Accordion.Root>
  );
}
