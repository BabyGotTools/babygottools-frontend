/**
 * Kit Business tools: calculators and document builders, listed on the Everyday hub.
 * Folded in, not built twice: `markup-calculator` → Profit Margin & Markup (it also works out a
 * price from a markup), `bill-generator` → Invoice Generator (a bill is an invoice; leave the
 * optional fields empty for a quick one).
 */
import type { KitToolDef } from "./defineKitTool";

const docPrivacy = (what: string) =>
  `No. ${what} is built in your browser, and the PDF is created on this device. Nothing is uploaded. If you turn on "Remember my details", your name, address, logo and payment details are kept in this browser's storage only, and turning it off deletes them.`;

export const kitBusinessDefs: KitToolDef[] = [
  /* ---------------------------------- calculators ---------------------------------- */
  {
    slug: "break-even-calculator",
    title: "Break-even Calculator",
    desc: "How many units you need to sell, and how much revenue, to cover your costs.",
    heroDesc:
      "Enter your fixed costs, your price and what each unit costs you to make or deliver, and see the sales you need before you start making a profit. Add a profit target to see the sales that reach it.",
    icon: "balance",
    subject: "Your numbers",
    tags: ["break-even point", "break even analysis", "contribution margin", "units to break even", "fixed costs"],
    related: ["profit-margin", "revenue-calculator", "roi-calculator", "unit-price"],
    faqs: [
      { q: "What counts as a fixed cost?", a: "Anything you pay whether you sell one unit or a thousand in that period: rent, salaries, software subscriptions, insurance. Costs that rise with each sale, like materials, packaging and payment fees, are variable costs." },
      { q: "What is the contribution margin?", a: "The price minus the variable cost of one unit. It's what each sale contributes towards your fixed costs, and once those are covered, towards profit." },
      { q: "Why is the answer rounded up?", a: "You can't sell part of a unit, so the break-even point is the first whole unit at which profit is no longer negative." },
    ],
  },
  {
    slug: "commission-calculator",
    title: "Commission Calculator",
    desc: "Sales commission at a flat or tiered rate, plus total earnings with base pay.",
    heroDesc:
      "Work out commission on a sales amount at a flat rate or with tiers, where higher sales earn a higher rate. Add base pay to see total earnings, and the table shows how each band was worked out.",
    icon: "percent",
    subject: "Your numbers",
    tags: ["sales commission", "tiered commission", "commission rate", "commission structure", "earnings calculator"],
    related: ["salary-calculator", "percentage-calculator", "profit-margin", "freelance-rate-calculator"],
    faqs: [
      { q: "What's the difference between the two tiered types?", a: "With \"each band at its own rate\", only the sales inside each band earn that band's rate, like tax brackets. With \"whole amount at the rate reached\", passing a threshold moves all of your sales to the higher rate, which pays more but creates a big jump at each threshold." },
      { q: "How do I write the tiers?", a: "One tier per line: the sales amount where it starts, then the rate. For example \"0: 5%\", \"20,000: 7.5%\", \"50,000: 10%\"." },
    ],
  },
  {
    slug: "conversion-rate",
    title: "Conversion Rate Calculator",
    desc: "Conversions as a share of visitors, with a likely range and revenue per visitor.",
    heroDesc:
      "Enter visitors and conversions to get your conversion rate, plus the range the true rate is likely in. Add revenue to see revenue per visitor and average order value, and a target to see what reaching it would be worth.",
    icon: "conversion_path",
    subject: "Your numbers",
    tags: ["conversion rate", "cro", "ecommerce conversion", "revenue per visitor", "average order value", "landing page"],
    related: ["ctr-calculator", "cpc-calculator", "roas-calculator", "percentage-calculator"],
    faqs: [
      { q: "What's a good conversion rate?", a: "It depends on what counts as a conversion. Online shops often see 1–4% of visitors buy, while sign-up pages for something free can convert 20% or more. Comparing against your own past rate is more useful than an industry average." },
      { q: "What is the likely range?", a: "Small numbers jump around: 3 sales from 100 visitors could easily be 1 or 6 next time. The range (a 95% Wilson interval) shows where the rate you'd see over many visitors probably lies, and it narrows as your traffic grows." },
    ],
  },
  {
    slug: "cpc-calculator",
    title: "CPC Calculator",
    desc: "Cost per click from ad spend and clicks, or the clicks a budget buys.",
    heroDesc:
      "Work out the cost per click of a campaign from what you spent and the clicks you got. You can also turn it around: find the total cost of a number of clicks, or how many clicks a budget buys at a given CPC.",
    icon: "ads_click",
    subject: "Your numbers",
    tags: ["cost per click", "cpc", "ppc", "google ads", "ad budget", "paid search"],
    related: ["cpm-calculator", "ctr-calculator", "roas-calculator", "conversion-rate"],
    faqs: [
      { q: "How is CPC calculated?", a: "Total ad cost divided by the number of clicks. Spending 500 for 400 clicks is a CPC of 1.25." },
      { q: "Is a lower CPC always better?", a: "Not on its own. Cheap clicks that never buy cost more in the end than pricier clicks that convert. Look at CPC together with your conversion rate and ROAS." },
    ],
  },
  {
    slug: "cpm-calculator",
    title: "CPM Calculator",
    desc: "Cost per thousand impressions, total cost, or the impressions a budget buys.",
    heroDesc:
      "Find the CPM (cost per thousand impressions) of a campaign from its cost and impressions. Or work out what a number of impressions will cost, or how many impressions a budget buys at a given CPM.",
    icon: "visibility",
    subject: "Your numbers",
    tags: ["cpm", "cost per mille", "cost per thousand impressions", "display ads", "ad budget"],
    related: ["cpc-calculator", "ctr-calculator", "roas-calculator", "conversion-rate"],
    faqs: [
      { q: "Why per thousand?", a: "A single impression costs a fraction of a cent, which is hard to compare. Pricing per 1,000 impressions (\"mille\" is Latin for thousand) gives numbers that are easy to read." },
      { q: "How do CPM and CPC relate?", a: "CPC = CPM ÷ (1,000 × CTR). At a 2.50 CPM and a 1% click-through rate, each click costs 0.25." },
    ],
  },
  {
    slug: "ctr-calculator",
    title: "CTR Calculator",
    desc: "Click-through rate from clicks and impressions, or the clicks to expect.",
    heroDesc:
      "Get the click-through rate of an ad, email or search result from its clicks and impressions. You can also work out the clicks to expect at a given CTR, or the impressions you need to reach a number of clicks.",
    icon: "touch_app",
    subject: "Your numbers",
    tags: ["click through rate", "ctr", "email ctr", "search ctr", "ad performance"],
    related: ["cpc-calculator", "cpm-calculator", "conversion-rate", "percentage-calculator"],
    faqs: [
      { q: "How is CTR calculated?", a: "Clicks divided by impressions, times 100. 250 clicks from 10,000 impressions is a 2.5% CTR." },
      { q: "What's a good CTR?", a: "It varies a lot by channel: search ads often get 3–6%, display ads well under 1%, and marketing emails 1–3% of recipients. Compare with your own earlier campaigns first." },
    ],
  },
  {
    slug: "roas-calculator",
    title: "ROAS Calculator",
    desc: "Return on ad spend, your break-even ROAS and the profit left after ads.",
    heroDesc:
      "Divide the revenue your ads brought in by what they cost to get your return on ad spend. Add your gross margin to see the ROAS you need to break even and whether the campaign actually made money.",
    icon: "campaign",
    subject: "Your numbers",
    tags: ["roas", "return on ad spend", "break even roas", "ad profitability", "marketing roi"],
    related: ["roi-calculator", "cpc-calculator", "conversion-rate", "profit-margin"],
    faqs: [
      { q: "What is a good ROAS?", a: "One above your break-even ROAS. With a 40% margin you need at least 2.5× just to cover the ad spend, so a 3× ROAS is profitable while the same 3× on a 25% margin loses money." },
      { q: "How is ROAS different from ROI?", a: "ROAS compares revenue with ad spend only. ROI compares profit with everything you invested, so it accounts for the cost of the products you sold too." },
    ],
  },
  {
    slug: "roi-calculator",
    title: "ROI Calculator",
    desc: "Return on investment, net gain and the annualised yearly return.",
    heroDesc:
      "Enter what you invested and what you got back to see your return on investment and net gain. Add how long you held it to get the annualised return, so investments of different lengths can be compared fairly.",
    icon: "trending_up",
    subject: "Your numbers",
    tags: ["roi", "return on investment", "annualized return", "cagr", "investment calculator"],
    related: ["roas-calculator", "compound-interest", "break-even-calculator", "percentage-change"],
    faqs: [
      { q: "Why does the annualised ROI look lower?", a: "A 35% gain over three years isn't 35% a year. Annualising finds the steady yearly return that would give the same result, which here is about 10.5% a year." },
      { q: "What should go in other costs?", a: "Anything you paid along the way that the amount invested doesn't include: fees, commissions, repairs, taxes. Leaving them out makes the ROI look better than it was." },
    ],
  },
  {
    slug: "profit-margin",
    title: "Profit Margin & Markup Calculator",
    desc: "Margin, markup and profit from cost and price, or the price for a target margin or markup.",
    heroDesc:
      "Enter a cost and a selling price to see your gross margin, markup and profit per sale. Or start from the margin or markup you want and get the price to charge, or work back from a price to the cost it allows.",
    icon: "sell",
    subject: "Your numbers",
    tags: ["profit margin", "markup calculator", "gross margin", "margin vs markup", "pricing calculator", "selling price"],
    related: ["break-even-calculator", "discount-calculator", "vat-calculator", "roas-calculator"],
    faqs: [
      { q: "What's the difference between margin and markup?", a: "Both use the same profit. Margin divides it by the selling price; markup divides it by the cost. Buying at 60 and selling at 100 is a 40% margin but a 66.7% markup." },
      { q: "Why can't a margin reach 100%?", a: "A 100% margin would mean the item cost nothing. Markup has no ceiling: a 300% markup is common for some products." },
      { q: "Is this gross or net margin?", a: "Gross margin, from the cost of the item itself. Net margin also takes off overheads like rent and salaries; the Break-even Calculator helps with those." },
    ],
  },
  {
    slug: "revenue-calculator",
    title: "Revenue Calculator",
    desc: "Revenue now and projected month by month with steady growth.",
    heroDesc:
      "Multiply units sold by price to get your monthly and yearly revenue, then project it forward with a monthly growth rate. The table shows each month and the running total, and a negative rate shows a decline.",
    icon: "monitoring",
    subject: "Your numbers",
    tags: ["revenue calculator", "revenue projection", "sales forecast", "monthly growth", "run rate", "mrr"],
    related: ["break-even-calculator", "compound-interest", "profit-margin", "percentage-change"],
    faqs: [
      { q: "What is the run rate?", a: "A month's revenue times 12: what a year would bring if every month were like that one. It's a quick way to compare months, not a forecast." },
      { q: "Why is 5% a month more than 60% a year?", a: "Growth compounds: each month grows on top of the last. 5% a month adds up to about 80% over a year." },
    ],
  },
  {
    slug: "salary-calculator",
    title: "Hourly ↔ Annual Salary Calculator",
    desc: "Convert pay between hourly, daily, weekly, monthly and yearly.",
    heroDesc:
      "Enter your pay for any period and see it as an hourly, daily, weekly, fortnightly, monthly and yearly amount. Set your hours, days and paid weeks so the numbers match how you actually work.",
    icon: "payments",
    subject: "Your numbers",
    tags: ["hourly to salary", "salary to hourly", "annual salary", "wage calculator", "pay converter", "hourly rate"],
    related: ["freelance-rate-calculator", "commission-calculator", "working-days", "percentage-calculator"],
    faqs: [
      { q: "How many working hours are in a year?", a: "At 40 hours a week for 52 weeks, 2,080. Some employers use 37.5 or 35 hours a week; set yours above." },
      { q: "Are these amounts before or after tax?", a: "Before tax. Income tax and social contributions depend on where you live, so they aren't taken off here." },
      { q: "Why isn't monthly pay four times weekly pay?", a: "A month is about 4.33 weeks on average (52 ÷ 12), so monthly pay is a bit more than four weeks' pay." },
    ],
  },
  {
    slug: "freelance-rate-calculator",
    title: "Freelance Rate Calculator",
    desc: "The hourly and day rate you need from your income goal, costs, tax and time off.",
    heroDesc:
      "Start from what you want to take home in a year, add your business costs, tax and time off, and get the hourly and day rate that pays for it all. Only billable hours count, so the rate covers the time you spend on admin and finding work too.",
    icon: "work",
    subject: "Your numbers",
    tags: ["freelance rate", "hourly rate calculator", "day rate", "contractor rate", "consulting fee", "what to charge"],
    related: ["salary-calculator", "invoice-hours", "invoice-generator", "break-even-calculator"],
    faqs: [
      { q: "How many billable hours should I count?", a: "Fewer than you work. Most freelancers bill 20–30 hours in a 40-hour week; the rest goes on email, admin, sales and invoicing." },
      { q: "Why add a safety margin?", a: "Work rarely arrives evenly, and clients pay late. A margin of 10–20% keeps a quiet month from becoming a problem." },
    ],
  },

  /* ----------------------------------- documents ----------------------------------- */
  {
    slug: "invoice-generator",
    title: "Invoice Generator",
    desc: "Professional invoices with line items, tax and discounts, downloaded as PDF.",
    heroDesc:
      "Fill in your details, your customer's and the items, and download a clean PDF invoice. Tax, discounts, shipping, part-payments and your logo are all optional, and the preview shows exactly what the PDF will look like.",
    icon: "receipt_long",
    subject: "Your invoice",
    privacy: docPrivacy("Your invoice"),
    tags: ["invoice generator", "invoice template", "free invoice maker", "pdf invoice", "bill generator", "gst invoice", "vat invoice"],
    related: ["invoice-hours", "quote-generator", "receipt-generator", "proforma-invoice"],
    faqs: [
      { q: "What must an invoice include?", a: "Usually your name and address, your customer's, a unique invoice number, the date, what you supplied with prices, the total and any tax. Some countries also need your tax registration number: add it to your details." },
      { q: "Can I make a quick, simple bill?", a: "Yes. Leave tax, discount, logo and payment details empty and the invoice only shows what you filled in." },
      { q: "Can I show GST as CGST and SGST?", a: "Yes. Set the tax name to GST and turn on the split: each rate is shown as two equal halves." },
    ],
  },
  {
    slug: "proforma-invoice",
    title: "Proforma Invoice",
    desc: "A preliminary invoice for quotes, prepayment and customs, downloaded as PDF.",
    heroDesc:
      "Create a proforma invoice that tells a buyer exactly what they'll be invoiced before the goods ship, with HS codes for customs if you need them. It's clearly marked as not a demand for payment, and downloads as a PDF.",
    icon: "request_quote",
    subject: "Your document",
    privacy: docPrivacy("Your document"),
    tags: ["proforma invoice", "pro forma invoice template", "customs invoice", "export invoice", "prepayment invoice"],
    related: ["invoice-generator", "quote-generator", "purchase-order", "packing-slip"],
    faqs: [
      { q: "How is a proforma different from an invoice?", a: "A proforma is a commitment to sell at these prices, sent before the sale is final. It isn't a request for payment and usually isn't a tax document; the real invoice follows when the goods ship." },
      { q: "When do I need one?", a: "When a buyer needs to pay in advance, arrange a letter of credit or import licence, or show customs what's coming." },
    ],
  },
  {
    slug: "quote-generator",
    title: "Quote / Estimate Generator",
    desc: "Price quotes with line items and a valid-until date, downloaded as PDF.",
    heroDesc:
      "Put together a quote or estimate with line items, tax and a date it's valid until, and download it as a PDF. It ends with a line for your customer to sign when they accept.",
    icon: "description",
    subject: "Your quote",
    privacy: docPrivacy("Your quote"),
    tags: ["quote generator", "estimate template", "price quote", "quotation format", "job estimate"],
    related: ["invoice-generator", "proforma-invoice", "purchase-order", "profit-margin"],
    faqs: [
      { q: "What's the difference between a quote and an estimate?", a: "A quote is a fixed price you agree to honour until the valid-until date. An estimate is your best guess, and the final price can change. Change the notes or terms to say which one you're giving." },
      { q: "How long should a quote be valid?", a: "Thirty days is common. Use a shorter period if your own costs change quickly." },
    ],
  },
  {
    slug: "receipt-generator",
    title: "Receipt Generator",
    desc: "Payment receipts with what was paid, how and when, downloaded as PDF.",
    heroDesc:
      "Make a receipt for a payment you received: who paid, what for, the amount and how it was paid. It's marked PAID, can show a remaining balance for part-payments, and downloads as a PDF.",
    icon: "receipt",
    subject: "Your receipt",
    privacy: docPrivacy("Your receipt"),
    tags: ["receipt generator", "payment receipt", "cash receipt", "rent receipt", "receipt template"],
    related: ["invoice-generator", "credit-note", "amount-in-words", "expense-report"],
    faqs: [
      { q: "What should a receipt show?", a: "Who received the money and who paid, the date, what the payment was for, the amount and the payment method. A receipt number helps both sides find it later." },
      { q: "Can I make a receipt for a part-payment?", a: "Yes. Enter the amount actually paid, and the receipt shows what's still to pay." },
    ],
  },
  {
    slug: "credit-note",
    title: "Credit Note",
    desc: "Credit notes for refunds, returns and invoice corrections, downloaded as PDF.",
    heroDesc:
      "Issue a credit note when goods come back or an invoice was too high. Reference the original invoice, list what's being credited with its tax, and download a PDF to send to your customer.",
    icon: "assignment_return",
    subject: "Your credit note",
    privacy: docPrivacy("Your credit note"),
    tags: ["credit note", "credit memo", "refund note", "invoice correction", "return credit"],
    related: ["invoice-generator", "receipt-generator", "purchase-order", "quote-generator"],
    faqs: [
      { q: "Why not just edit the invoice?", a: "Once an invoice is sent, most tax rules say it shouldn't be changed or deleted. A credit note reverses all or part of it and leaves a clear record for both sides." },
      { q: "Should the credit note include tax?", a: "Yes, at the same rate as the original invoice, so the tax you declared is reduced by the right amount." },
    ],
  },
  {
    slug: "purchase-order",
    title: "Purchase Order Generator",
    desc: "Purchase orders for your suppliers with delivery address and date, as PDF.",
    heroDesc:
      "Create a purchase order to send a supplier: what you're ordering, the agreed prices, where to deliver and by when. It has a line for an authorised signature and downloads as a PDF.",
    icon: "shopping_cart",
    subject: "Your order",
    privacy: docPrivacy("Your order"),
    tags: ["purchase order", "po template", "po generator", "supplier order", "procurement"],
    related: ["packing-slip", "invoice-generator", "quote-generator", "proforma-invoice"],
    faqs: [
      { q: "What's the PO number for?", a: "Your supplier puts it on their invoice and delivery note, so you can match what arrives and what you're billed to what you ordered." },
      { q: "Is a purchase order a contract?", a: "Once the supplier accepts it, a PO usually becomes a binding agreement at the prices and terms it states." },
    ],
  },
  {
    slug: "packing-slip",
    title: "Packing Slip",
    desc: "A list of what's in a shipment, without prices, downloaded as PDF.",
    heroDesc:
      "Make a packing slip to put in the box: the order number, ship-to address, and each item with the quantity ordered and shipped. There are no prices, so it's safe for gifts and drop-shipping.",
    icon: "inventory_2",
    subject: "Your packing slip",
    privacy: docPrivacy("Your packing slip"),
    tags: ["packing slip", "packing list", "delivery note", "shipping slip", "dispatch note"],
    related: ["purchase-order", "invoice-generator", "barcode-generator", "proforma-invoice"],
    faqs: [
      { q: "Why does a packing slip have no prices?", a: "It's for the person opening the box, who may not be the buyer. They only need to check that everything arrived." },
      { q: "What if not everything ships at once?", a: "Enter the quantity shipped for each item. The slip totals both columns and shows how many items are still to follow." },
    ],
  },
  {
    slug: "expense-report",
    title: "Expense Report",
    desc: "Itemised expenses with categories and totals, ready to submit as PDF.",
    heroDesc:
      "List the expenses you paid for work with dates, categories and amounts, and download a tidy report to submit for reimbursement. It totals each category and takes off any advance you were given.",
    icon: "account_balance_wallet",
    subject: "Your report",
    privacy: docPrivacy("Your report"),
    tags: ["expense report", "expense claim", "reimbursement form", "travel expenses", "expense template"],
    related: ["receipt-generator", "fuel-cost-calculator", "invoice-generator", "split-bill"],
    faqs: [
      { q: "Do I need to attach receipts?", a: "Most employers and tax rules require a receipt for each expense. Keep them together and number them to match the lines of the report." },
      { q: "What is the advance?", a: "Money you were given before the trip or purchase. It's taken off the total, so the report shows only what you're still owed." },
    ],
  },
  {
    slug: "invoice-hours",
    title: "Timesheet to Invoice",
    desc: "Turn hours × rate into an invoice, with optional rounding, as PDF.",
    heroDesc:
      "Log your time entries as hours or h:mm, set your hourly rate and download an invoice with the total hours worked. Rounding (to 6, 15 or 30 minutes) is applied to each entry, and lines can have their own rate.",
    icon: "schedule",
    subject: "Your invoice",
    privacy: docPrivacy("Your invoice"),
    tags: ["timesheet invoice", "hourly invoice", "time billing", "freelance invoice", "hours invoice"],
    related: ["invoice-generator", "freelance-rate-calculator", "time-calculator", "salary-calculator"],
    faqs: [
      { q: "How do I enter time?", a: "Either as decimal hours (1.5) or as hours and minutes (1:30). \"90m\" and \"2h 15m\" also work." },
      { q: "How does rounding work?", a: "Each entry is rounded up to the step you choose. With 15-minute rounding, 1:05 is billed as 1:15. Rounding happens per entry, which is how most contracts define it." },
    ],
  },
];
