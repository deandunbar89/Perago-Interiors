export const STAGES = [
  "LEAD",
  "REVIEWING",
  "TENDER_SUBMITTED",
  "WON",
  "LOST",
  "DECLINED",
  "ON_HOLD",
] as const;

export type Stage = (typeof STAGES)[number];

export const STAGE_LABELS: Record<Stage, string> = {
  LEAD: "Lead",
  REVIEWING: "Reviewing",
  TENDER_SUBMITTED: "Submitted",
  WON: "Won",
  LOST: "Lost",
  DECLINED: "Declined",
  ON_HOLD: "On Hold",
};

export const STAGE_COLORS: Record<Stage, { bg: string; text: string; dot: string }> = {
  LEAD: { bg: "bg-slate-100", text: "text-slate-700", dot: "bg-slate-400" },
  REVIEWING: { bg: "bg-blue-50", text: "text-blue-700", dot: "bg-blue-500" },
  TENDER_SUBMITTED: { bg: "bg-amber-50", text: "text-amber-700", dot: "bg-amber-500" },
  WON: { bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-500" },
  LOST: { bg: "bg-red-50", text: "text-red-700", dot: "bg-red-500" },
  DECLINED: { bg: "bg-orange-50", text: "text-orange-700", dot: "bg-orange-500" },
  ON_HOLD: { bg: "bg-purple-50", text: "text-purple-700", dot: "bg-purple-500" },
};

export const DOC_CATEGORIES = [
  "DECISIONS_LOG",
  "DRAWING",
  "TENDER_DOC",
  "CONTRACT",
  "CORRESPONDENCE",
  "OTHER",
] as const;

export type DocCategory = (typeof DOC_CATEGORIES)[number];

export const DOC_CATEGORY_LABELS: Record<DocCategory, string> = {
  DECISIONS_LOG: "Decisions Log",
  DRAWING: "Drawing",
  TENDER_DOC: "Tender Document",
  CONTRACT: "Contract",
  CORRESPONDENCE: "Correspondence",
  OTHER: "Other",
};

export const PROJECT_TYPES = [
  "DESIGN_BUILD",
  "BUILD",
  "PROJECT_MANAGEMENT",
  "CONSULTANCY",
  "LABOUR_SUPPLY",
] as const;

export type ProjectType = (typeof PROJECT_TYPES)[number];

export const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
  DESIGN_BUILD: "Design & Build",
  BUILD: "Build",
  PROJECT_MANAGEMENT: "Project Management",
  CONSULTANCY: "Consultancy",
  LABOUR_SUPPLY: "Labour Supply",
};

export const TEMPERATURES = ["HOT", "WARM", "COLD"] as const;

export type Temperature = (typeof TEMPERATURES)[number];

export const TEMPERATURE_LABELS: Record<Temperature, string> = {
  HOT: "Hot",
  WARM: "Warm",
  COLD: "Cold",
};

export const TEMPERATURE_COLORS: Record<Temperature, { bg: string; text: string; dot: string }> = {
  HOT: { bg: "bg-red-50", text: "text-red-700", dot: "bg-red-500" },
  WARM: { bg: "bg-amber-50", text: "text-amber-700", dot: "bg-amber-500" },
  COLD: { bg: "bg-sky-50", text: "text-sky-700", dot: "bg-sky-500" },
};

export const PM_STATUSES = ["ACTIVE", "ON_HOLD", "COMPLETE"] as const;

export type PmStatus = (typeof PM_STATUSES)[number];

export const PM_STATUS_LABELS: Record<PmStatus, string> = {
  ACTIVE: "Active",
  ON_HOLD: "On Hold",
  COMPLETE: "Complete",
};

export const PM_STATUS_COLORS: Record<PmStatus, { bg: string; text: string; dot: string }> = {
  ACTIVE: { bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-500" },
  ON_HOLD: { bg: "bg-amber-50", text: "text-amber-700", dot: "bg-amber-500" },
  COMPLETE: { bg: "bg-slate-100", text: "text-slate-600", dot: "bg-slate-400" },
};

export const PM_DOC_CATEGORIES = [
  "PROCUREMENT",
  "DESIGN",
  "COMMERCIAL",
  "SITE_WORKS",
  "OPERATIONS",
] as const;

export type PmDocCategory = (typeof PM_DOC_CATEGORIES)[number];

export const PM_DOC_CATEGORY_LABELS: Record<PmDocCategory, string> = {
  PROCUREMENT: "Procurement",
  DESIGN: "Design",
  COMMERCIAL: "Commercial",
  SITE_WORKS: "Site Works",
  OPERATIONS: "Operations",
};

export const UPLOAD_MODES = ["SINGLE", "MULTIPLE"] as const;
export type UploadMode = (typeof UPLOAD_MODES)[number];

/** Upload sections that hold prices. Their files are hidden everywhere in the app from anyone
 * without "Can see pricing" (admins always can). Matched by section name, any case. */
export const RESTRICTED_SECTION_NAMES = ["Priced BOQ", "Cost Comparison"];
export function isRestrictedSection(name: string | null | undefined) {
  if (!name) return false;
  const n = name.trim().toLowerCase();
  return RESTRICTED_SECTION_NAMES.some((r) => r.toLowerCase() === n);
}

/** Upload sections every CRM project gets on its Commercial tab (more can be added per project). */
export const DEFAULT_CRM_COMMERCIAL_SECTIONS: { name: string; mode: UploadMode }[] = [
  { name: "Quotation", mode: "MULTIPLE" },
  { name: "BOQ", mode: "MULTIPLE" },
  { name: "Priced BOQ", mode: "MULTIPLE" },
  { name: "Cost Comparison", mode: "MULTIPLE" },
  { name: "Supplier Quotations", mode: "MULTIPLE" },
  { name: "Pricing & Estimates", mode: "MULTIPLE" },
  { name: "Value Engineering", mode: "MULTIPLE" },
  { name: "Revised Offers", mode: "MULTIPLE" },
];

export const DEFAULT_PM_SUBSECTIONS: {
  category: PmDocCategory;
  alsoInCategory?: PmDocCategory;
  name: string;
  mode: UploadMode;
}[] = [
  { category: "PROCUREMENT", alsoInCategory: "DESIGN", name: "Material Register", mode: "SINGLE" },
  { category: "PROCUREMENT", name: "Procurement Schedule", mode: "SINGLE" },
  { category: "PROCUREMENT", name: "Purchase Orders", mode: "MULTIPLE" },
  { category: "PROCUREMENT", name: "Supplier Quotations", mode: "MULTIPLE" },
  { category: "PROCUREMENT", name: "Delivery Register", mode: "SINGLE" },
  { category: "PROCUREMENT", name: "Approved Submittals", mode: "MULTIPLE" },

  { category: "DESIGN", name: "Drawing Register", mode: "SINGLE" },
  { category: "DESIGN", name: "Drawings", mode: "MULTIPLE" },
  { category: "DESIGN", name: "TDS Sheets", mode: "MULTIPLE" },
  { category: "DESIGN", name: "Design Approvals", mode: "MULTIPLE" },

  { category: "COMMERCIAL", name: "Contracts", mode: "MULTIPLE" },
  { category: "COMMERCIAL", name: "Variations / Change Orders", mode: "MULTIPLE" },
  { category: "COMMERCIAL", name: "Invoices", mode: "MULTIPLE" },
  { category: "COMMERCIAL", name: "Payment Certificates", mode: "MULTIPLE" },
  { category: "COMMERCIAL", name: "Cost Reports", mode: "SINGLE" },
  { category: "COMMERCIAL", name: "BOQ", mode: "MULTIPLE" },
  { category: "COMMERCIAL", name: "Priced BOQ", mode: "MULTIPLE" },

  { category: "SITE_WORKS", name: "Daily Site Diary", mode: "MULTIPLE" },
  { category: "SITE_WORKS", name: "Site Photos", mode: "MULTIPLE" },
  { category: "SITE_WORKS", name: "Inspection Requests", mode: "MULTIPLE" },
  { category: "SITE_WORKS", name: "Method Statements / RAMS", mode: "MULTIPLE" },
  { category: "SITE_WORKS", name: "Site Instructions", mode: "MULTIPLE" },

  { category: "OPERATIONS", name: "Decisions Log", mode: "MULTIPLE" },
  { category: "OPERATIONS", name: "Program / Master Schedule", mode: "SINGLE" },
  { category: "OPERATIONS", name: "7-Day Look Ahead", mode: "SINGLE" },
  { category: "OPERATIONS", name: "Weekly Report", mode: "MULTIPLE" },
  { category: "OPERATIONS", name: "Monthly Report", mode: "MULTIPLE" },
  { category: "OPERATIONS", name: "Meeting Minutes", mode: "MULTIPLE" },
];

export const TRADES = [
  "AV_IT_SYSTEMS",
  "ACOUSTICS_CEILINGS",
  "ARCHITECTURE_INTERIOR_DESIGN",
  "ART_ACCESSORIES",
  "AUTOMOTIVE",
  "AWNINGS_SHADING",
  "BUILDING_AUTOMATION_CONTROLS",
  "BUILDING_CONTRACTING",
  "BUILDING_MATERIALS_TRADING",
  "CARPETS_RUGS",
  "CLEANING_FACILITIES_MANAGEMENT",
  "CONCRETE_SCREED",
  "CURTAINS_BLINDS",
  "DOORS_SHUTTERS",
  "ELECTRICAL_SUPPLIES_SERVICES",
  "ENERGY_SUSTAINABILITY",
  "ENGINEERING_CONSULTANCY",
  "EQUIPMENT_RENTAL",
  "FACADES_CURTAIN_WALLING",
  "FIRE_SAFETY",
  "FIT_OUT_INTERIOR_DECORATION",
  "FLOORING",
  "FLORIST_PLANTS",
  "FOOD_BEVERAGE",
  "FURNITURE",
  "GAS_PIPING_SYSTEMS",
  "GENERAL_TRADING",
  "GLAZING_ALUMINIUM",
  "HVAC_REFRIGERATION",
  "HARDWARE_IRONMONGERY",
  "HOTEL_HOSPITALITY",
  "INSULATION_WATERPROOFING",
  "JOINERY_CARPENTRY",
  "KITCHENS_APPLIANCES",
  "LANDSCAPING_POOLS",
  "LIFTS_ESCALATORS",
  "LIGHTING",
  "LOGISTICS_TRANSPORT",
  "MEP_ELECTROMECHANICAL",
  "MANPOWER_RECRUITMENT",
  "METAL_WORKS_FABRICATION",
  "NOT_DETERMINED",
  "OFFICE_EQUIPMENT_FURNITURE",
  "PACKAGING",
  "PAINTING_DECORATION",
  "PAINTS_COATINGS",
  "PARTITIONS_OPERABLE_WALLS",
  "PEST_CONTROL",
  "PLASTERING_TILING",
  "PLASTICS_COMPOSITES",
  "PLUMBING_SANITARYWARE",
  "PRINTING",
  "PROFESSIONAL_SERVICES",
  "REAL_ESTATE_DEVELOPMENT",
  "RETAIL_DISTRIBUTION",
  "SCAFFOLDING_ACCESS",
  "SECURITY_ELV_SYSTEMS",
  "SIGNAGE_ADVERTISING",
  "SOLID_SURFACE_WORKTOPS",
  "SPORTS_RECREATION_EQUIPMENT",
  "STEEL_STRUCTURES",
  "STONE_MARBLE_GRANITE",
  "STORAGE_RACKING",
  "TECHNICAL_SERVICES_GENERAL",
  "TESTING_INSPECTION",
  "TILES_CERAMICS",
  "TIMBER_WOOD_PRODUCTS",
  "TOOLS_MACHINERY",
  "TRAINING_HR",
  "UNIFORMS_WORKWEAR",
  "UPHOLSTERY_SOFT_FURNISHING",
  "WALLCOVERINGS",
  "WATER_TREATMENT",
] as const;

export type Trade = (typeof TRADES)[number];

export const TRADE_LABELS: Record<Trade, string> = {
  AV_IT_SYSTEMS: "AV & IT Systems",
  ACOUSTICS_CEILINGS: "Acoustics & Ceilings",
  ARCHITECTURE_INTERIOR_DESIGN: "Architecture & Interior Design",
  ART_ACCESSORIES: "Art & Accessories",
  AUTOMOTIVE: "Automotive",
  AWNINGS_SHADING: "Awnings & Shading",
  BUILDING_AUTOMATION_CONTROLS: "Building Automation & Controls",
  BUILDING_CONTRACTING: "Building Contracting",
  BUILDING_MATERIALS_TRADING: "Building Materials Trading",
  CARPETS_RUGS: "Carpets & Rugs",
  CLEANING_FACILITIES_MANAGEMENT: "Cleaning & Facilities Management",
  CONCRETE_SCREED: "Concrete & Screed",
  CURTAINS_BLINDS: "Curtains & Blinds",
  DOORS_SHUTTERS: "Doors & Shutters",
  ELECTRICAL_SUPPLIES_SERVICES: "Electrical Supplies & Services",
  ENERGY_SUSTAINABILITY: "Energy & Sustainability",
  ENGINEERING_CONSULTANCY: "Engineering Consultancy",
  EQUIPMENT_RENTAL: "Equipment Rental",
  FACADES_CURTAIN_WALLING: "Facades & Curtain Walling",
  FIRE_SAFETY: "Fire & Safety",
  FIT_OUT_INTERIOR_DECORATION: "Fit-Out & Interior Decoration",
  FLOORING: "Flooring",
  FLORIST_PLANTS: "Florist & Plants",
  FOOD_BEVERAGE: "Food & Beverage",
  FURNITURE: "Furniture",
  GAS_PIPING_SYSTEMS: "Gas & Piping Systems",
  GENERAL_TRADING: "General Trading",
  GLAZING_ALUMINIUM: "Glazing & Aluminium",
  HVAC_REFRIGERATION: "HVAC & Refrigeration",
  HARDWARE_IRONMONGERY: "Hardware & Ironmongery",
  HOTEL_HOSPITALITY: "Hotel & Hospitality",
  INSULATION_WATERPROOFING: "Insulation & Waterproofing",
  JOINERY_CARPENTRY: "Joinery & Carpentry",
  KITCHENS_APPLIANCES: "Kitchens & Appliances",
  LANDSCAPING_POOLS: "Landscaping & Pools",
  LIFTS_ESCALATORS: "Lifts & Escalators",
  LIGHTING: "Lighting",
  LOGISTICS_TRANSPORT: "Logistics & Transport",
  MEP_ELECTROMECHANICAL: "MEP / Electromechanical",
  MANPOWER_RECRUITMENT: "Manpower & Recruitment",
  METAL_WORKS_FABRICATION: "Metal Works & Fabrication",
  NOT_DETERMINED: "Not Determined",
  OFFICE_EQUIPMENT_FURNITURE: "Office Equipment & Furniture",
  PACKAGING: "Packaging",
  PAINTING_DECORATION: "Painting & Decoration",
  PAINTS_COATINGS: "Paints & Coatings",
  PARTITIONS_OPERABLE_WALLS: "Partitions & Operable Walls",
  PEST_CONTROL: "Pest Control",
  PLASTERING_TILING: "Plastering & Tiling",
  PLASTICS_COMPOSITES: "Plastics & Composites",
  PLUMBING_SANITARYWARE: "Plumbing & Sanitaryware",
  PRINTING: "Printing",
  PROFESSIONAL_SERVICES: "Professional Services",
  REAL_ESTATE_DEVELOPMENT: "Real Estate & Development",
  RETAIL_DISTRIBUTION: "Retail & Distribution",
  SCAFFOLDING_ACCESS: "Scaffolding & Access",
  SECURITY_ELV_SYSTEMS: "Security & ELV Systems",
  SIGNAGE_ADVERTISING: "Signage & Advertising",
  SOLID_SURFACE_WORKTOPS: "Solid Surface & Worktops",
  SPORTS_RECREATION_EQUIPMENT: "Sports & Recreation Equipment",
  STEEL_STRUCTURES: "Steel Structures",
  STONE_MARBLE_GRANITE: "Stone, Marble & Granite",
  STORAGE_RACKING: "Storage & Racking",
  TECHNICAL_SERVICES_GENERAL: "Technical Services (General)",
  TESTING_INSPECTION: "Testing & Inspection",
  TILES_CERAMICS: "Tiles & Ceramics",
  TIMBER_WOOD_PRODUCTS: "Timber & Wood Products",
  TOOLS_MACHINERY: "Tools & Machinery",
  TRAINING_HR: "Training & HR",
  UNIFORMS_WORKWEAR: "Uniforms & Workwear",
  UPHOLSTERY_SOFT_FURNISHING: "Upholstery & Soft Furnishing",
  WALLCOVERINGS: "Wallcoverings",
  WATER_TREATMENT: "Water Treatment",
};

export const VENDOR_TYPES = ["SUPPLIER", "CONTRACTOR"] as const;
export type VendorType = (typeof VENDOR_TYPES)[number];

export const VENDOR_TYPE_LABELS: Record<VendorType, string> = {
  SUPPLIER: "Supplier",
  CONTRACTOR: "Contractor",
};

export const VENDOR_STATUSES = ["ACTIVE", "INACTIVE"] as const;
export type VendorStatus = (typeof VENDOR_STATUSES)[number];

export const VENDOR_STATUS_LABELS: Record<VendorStatus, string> = {
  ACTIVE: "Active",
  INACTIVE: "Inactive",
};

export const VENDOR_DOC_TYPES = ["INVOICE", "PURCHASE_ORDER", "LPO", "QUOTE"] as const;
export type VendorDocType = (typeof VENDOR_DOC_TYPES)[number];

export const VENDOR_DOC_TYPE_LABELS: Record<VendorDocType, string> = {
  INVOICE: "Invoices",
  PURCHASE_ORDER: "Purchase Orders",
  LPO: "LPOs",
  QUOTE: "Quotes",
};

export const SNAG_PRIORITIES = ["LOW", "MEDIUM", "HIGH"] as const;
export type SnagPriority = (typeof SNAG_PRIORITIES)[number];

export const SNAG_PRIORITY_LABELS: Record<SnagPriority, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
};

export const SNAG_PRIORITY_COLORS: Record<SnagPriority, { bg: string; text: string }> = {
  LOW: { bg: "bg-slate-100", text: "text-slate-600" },
  MEDIUM: { bg: "bg-amber-50", text: "text-amber-700" },
  HIGH: { bg: "bg-red-50", text: "text-red-700" },
};

export const SNAG_CATEGORIES = ["SNAG", "DEFECT", "PUNCH_ITEM"] as const;
export type SnagCategory = (typeof SNAG_CATEGORIES)[number];

export const SNAG_CATEGORY_LABELS: Record<SnagCategory, string> = {
  SNAG: "Snag",
  DEFECT: "Defect",
  PUNCH_ITEM: "Punch Item",
};

export const APP_SECTIONS = ["CRM", "PM", "TASKS", "SNAGS", "VENDORS", "AI", "REPORTS", "FINANCE", "RECRUITMENT", "RATES"] as const;
export type AppSection = (typeof APP_SECTIONS)[number];

export const APP_SECTION_LABELS: Record<AppSection, string> = {
  CRM: "CRM",
  PM: "Project Management",
  TASKS: "Tasks",
  SNAGS: "Snags",
  VENDORS: "Vendors",
  AI: "AI",
  REPORTS: "Reports",
  FINANCE: "Finance",
  RECRUITMENT: "Recruitment",
  RATES: "Rate library",
};

export const NOTIFICATION_TYPES = [...APP_SECTIONS, "MENTION"] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const NOTIFICATION_TYPE_LABELS: Record<NotificationType, string> = {
  ...APP_SECTION_LABELS,
  MENTION: "Mentions (@you)",
};

export const REPORT_SECTIONS = ["SITE_PROGRESS", "COMMERCIAL", "PROCUREMENT", "HSE", "DESIGN", "RISKS"] as const;
export type ReportSection = (typeof REPORT_SECTIONS)[number];

export const REPORT_SECTION_LABELS: Record<ReportSection, string> = {
  SITE_PROGRESS: "Site Progress",
  COMMERCIAL: "Commercial",
  PROCUREMENT: "Procurement",
  HSE: "HSE",
  DESIGN: "Design",
  RISKS: "Risks",
};

export const REPORT_PERIOD_TYPES = ["WEEKLY", "MONTHLY"] as const;
export type ReportPeriodType = (typeof REPORT_PERIOD_TYPES)[number];

export const REPORT_PERIOD_TYPE_LABELS: Record<ReportPeriodType, string> = {
  WEEKLY: "Weekly",
  MONTHLY: "Monthly",
};

export const ORDER_TYPES = ["PO", "LPO", "CONTRACT", "QUOTE"] as const;
export type OrderType = (typeof ORDER_TYPES)[number];

export const ORDER_TYPE_LABELS: Record<OrderType, string> = {
  PO: "Purchase Order",
  LPO: "LPO",
  CONTRACT: "Subcontract",
  QUOTE: "Quote",
};

export const PAYMENT_DIRECTIONS = ["RECEIVED", "PAID"] as const;
export type PaymentDirection = (typeof PAYMENT_DIRECTIONS)[number];

export const PAYMENT_DIRECTION_LABELS: Record<PaymentDirection, string> = {
  RECEIVED: "Received from client",
  PAID: "Paid to supplier",
};

export const AI_SUBSCRIPTION_STATUSES = ["ACTIVE", "CANCELLED"] as const;
export type AiSubscriptionStatus = (typeof AI_SUBSCRIPTION_STATUSES)[number];

export const AI_SUBSCRIPTION_STATUS_LABELS: Record<AiSubscriptionStatus, string> = {
  ACTIVE: "Active",
  CANCELLED: "Cancelled",
};

export function formatNumber(value: number | null | undefined) {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
}

export function formatCurrency(value: number | null | undefined, currency = "AED") {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

// ───────────────────────── Recruitment ─────────────────────────

export const VACANCY_STATUSES = ["DRAFT", "OPEN", "ON_HOLD", "FILLED", "CLOSED"] as const;
export type VacancyStatus = (typeof VACANCY_STATUSES)[number];

export const VACANCY_STATUS_LABELS: Record<VacancyStatus, string> = {
  DRAFT: "Draft",
  OPEN: "Open",
  ON_HOLD: "On hold",
  FILLED: "Filled",
  CLOSED: "Closed",
};

export const VACANCY_STATUS_COLORS: Record<VacancyStatus, { bg: string; text: string }> = {
  DRAFT: { bg: "bg-slate-100", text: "text-slate-600" },
  OPEN: { bg: "bg-emerald-50", text: "text-emerald-700" },
  ON_HOLD: { bg: "bg-amber-50", text: "text-amber-700" },
  FILLED: { bg: "bg-blue-50", text: "text-blue-700" },
  CLOSED: { bg: "bg-slate-100", text: "text-slate-500" },
};

export const EMPLOYMENT_TYPES = ["FULL_TIME", "PART_TIME", "CONTRACT", "INTERN"] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  FULL_TIME: "Full-time",
  PART_TIME: "Part-time",
  CONTRACT: "Contract",
  INTERN: "Internship",
};

export const CANDIDATE_STAGES = [
  "NEW",
  "SCREENING",
  "INTERVIEW_SCHEDULING",
  "INTERVIEW_BOOKED",
  "INTERVIEW",
  "OFFER",
  "HIRED",
  "REJECTED",
  "ARCHIVED",
] as const;
export type CandidateStage = (typeof CANDIDATE_STAGES)[number];

export const CANDIDATE_STAGE_LABELS: Record<CandidateStage, string> = {
  NEW: "New",
  SCREENING: "Screening",
  INTERVIEW_SCHEDULING: "Interview (scheduling)",
  INTERVIEW_BOOKED: "Interview (booked)",
  INTERVIEW: "Interview conducted",
  OFFER: "Offer",
  HIRED: "Hired",
  REJECTED: "Rejected",
  ARCHIVED: "Archived",
};

export const CANDIDATE_STAGE_COLORS: Record<CandidateStage, { bg: string; text: string }> = {
  NEW: { bg: "bg-slate-100", text: "text-slate-600" },
  SCREENING: { bg: "bg-blue-50", text: "text-blue-700" },
  INTERVIEW_SCHEDULING: { bg: "bg-indigo-50", text: "text-indigo-700" },
  INTERVIEW_BOOKED: { bg: "bg-purple-50", text: "text-purple-700" },
  INTERVIEW: { bg: "bg-violet-50", text: "text-violet-700" },
  OFFER: { bg: "bg-amber-50", text: "text-amber-700" },
  HIRED: { bg: "bg-emerald-50", text: "text-emerald-700" },
  REJECTED: { bg: "bg-red-50", text: "text-red-700" },
  ARCHIVED: { bg: "bg-stone-200", text: "text-stone-600" },
};

export const INTERVIEW_ROUNDS = ["SCREENING_CALL", "FIRST", "SECOND", "FINAL", "OTHER"] as const;
export type InterviewRound = (typeof INTERVIEW_ROUNDS)[number];

export const INTERVIEW_ROUND_LABELS: Record<InterviewRound, string> = {
  SCREENING_CALL: "Screening call",
  FIRST: "First interview",
  SECOND: "Second interview",
  FINAL: "Final interview",
  OTHER: "Other",
};

export const INTERVIEW_RECOMMENDATIONS = ["STRONG_YES", "YES", "MAYBE", "NO"] as const;
export type InterviewRecommendation = (typeof INTERVIEW_RECOMMENDATIONS)[number];

export const INTERVIEW_RECOMMENDATION_LABELS: Record<InterviewRecommendation, string> = {
  STRONG_YES: "Strong yes",
  YES: "Yes",
  MAYBE: "Maybe",
  NO: "No",
};

export const INTERVIEW_RECOMMENDATION_COLORS: Record<InterviewRecommendation, { bg: string; text: string }> = {
  STRONG_YES: { bg: "bg-emerald-50", text: "text-emerald-700" },
  YES: { bg: "bg-green-50", text: "text-green-700" },
  MAYBE: { bg: "bg-amber-50", text: "text-amber-700" },
  NO: { bg: "bg-red-50", text: "text-red-700" },
};

/** The scorecard every interview is marked against, each 1–5. */
export const SCORE_CRITERIA = [
  { key: "EXPERIENCE", label: "Relevant experience" },
  { key: "SKILLS", label: "Technical skills" },
  { key: "COMMUNICATION", label: "Communication" },
  { key: "CULTURE", label: "Culture fit" },
  { key: "POTENTIAL", label: "Potential and initiative" },
] as const;
export type ScoreCriterion = (typeof SCORE_CRITERIA)[number]["key"];

/** Role-specific scorecard: five more 1–5 criteria picked by the vacancy title (keys ROLE_1…ROLE_5). */
const ROLE_SCORE_SETS: { match: string; labels: string[] }[] = [
  {
    match: "project engineer",
    labels: [
      "Fit-out site management",
      "MEP & trade coordination",
      "Programme, planning & reporting",
      "Subcontractor & supplier management",
      "HSE, quality & snagging; authority approvals",
    ],
  },
  {
    match: "quantity surveyor",
    labels: [
      "Quantity take-off (PlanSwift / CAD / PDF)",
      "BOQ preparation & pricing",
      "Procurement: RFQs and quote comparison",
      "Variations, valuations & payment applications",
      "Cost control & reporting; fit-out knowledge",
    ],
  },
  {
    match: "document controller",
    labels: [
      "Document control systems",
      "Filing, revisions & transmittals",
      "MS Office / Excel",
      "Admin, diary & correspondence support",
      "Accuracy & attention to detail",
    ],
  },
];

export const ROLE_SCORE_KEYS = ["ROLE_1", "ROLE_2", "ROLE_3", "ROLE_4", "ROLE_5"] as const;

export function roleScoreCriteria(vacancyTitle: string): { key: string; label: string }[] {
  const t = vacancyTitle.toLowerCase();
  const set = ROLE_SCORE_SETS.find((s) => t.includes(s.match));
  return ROLE_SCORE_KEYS.map((key, i) => ({ key, label: set ? set.labels[i] : `Role skill ${i + 1}` }));
}

/** The grading card's tick-box checklist. */
export const INTERVIEW_CHECKLIST = [
  { key: "ON_TIME", label: "Arrived on time" },
  { key: "PRESENTABLE", label: "Presentable / professional" },
  { key: "CV_MATCHES", label: "CV matches discussion" },
  { key: "DRIVING_LICENCE", label: "UAE driving licence" },
  { key: "VISA_OK", label: "Visa / right to work confirmed" },
  { key: "NOTICE_CONFIRMED", label: "Notice period confirmed" },
  { key: "SALARY_CONFIRMED", label: "Salary expectation confirmed" },
  { key: "REFERENCES", label: "References available" },
  { key: "DUBAI_FITOUT", label: "Fit-out experience in Dubai" },
  { key: "PORTFOLIO", label: "Portfolio / samples shown" },
] as const;

export const OFFER_STATUSES = ["DRAFT", "SENT", "ACCEPTED", "DECLINED"] as const;
export type OfferStatus = (typeof OFFER_STATUSES)[number];

export const OFFER_STATUS_LABELS: Record<OfferStatus, string> = {
  DRAFT: "Draft",
  SENT: "Sent",
  ACCEPTED: "Accepted",
  DECLINED: "Declined",
};

export const OFFER_STATUS_COLORS: Record<OfferStatus, { bg: string; text: string }> = {
  DRAFT: { bg: "bg-slate-100", text: "text-slate-600" },
  SENT: { bg: "bg-blue-50", text: "text-blue-700" },
  ACCEPTED: { bg: "bg-emerald-50", text: "text-emerald-700" },
  DECLINED: { bg: "bg-red-50", text: "text-red-700" },
};

export const RECRUITMENT_DOC_TYPES = ["CV", "COVER_LETTER", "OFFER_LETTER", "OTHER"] as const;
export type RecruitmentDocType = (typeof RECRUITMENT_DOC_TYPES)[number];

export const RECRUITMENT_DOC_TYPE_LABELS: Record<RecruitmentDocType, string> = {
  CV: "CV",
  COVER_LETTER: "Cover letter",
  OFFER_LETTER: "Offer letter",
  OTHER: "Other documents",
};

/** Folder name each document type is filed under in Google Drive. */
export const RECRUITMENT_DRIVE_FOLDERS: Record<RecruitmentDocType, string> = {
  CV: "CV",
  COVER_LETTER: "Cover Letter",
  OFFER_LETTER: "Offer Letter",
  OTHER: "Other Documents",
};

export const EMIRATES = [
  "DUBAI",
  "ABU_DHABI",
  "SHARJAH",
  "AJMAN",
  "RAS_AL_KHAIMAH",
  "FUJAIRAH",
  "UMM_AL_QUWAIN",
  "OUTSIDE_UAE",
] as const;
export type Emirate = (typeof EMIRATES)[number];

export const EMIRATE_LABELS: Record<Emirate, string> = {
  DUBAI: "Dubai",
  ABU_DHABI: "Abu Dhabi",
  SHARJAH: "Sharjah",
  AJMAN: "Ajman",
  RAS_AL_KHAIMAH: "Ras Al Khaimah",
  FUJAIRAH: "Fujairah",
  UMM_AL_QUWAIN: "Umm Al Quwain",
  OUTSIDE_UAE: "Outside the UAE",
};
