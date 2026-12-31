import type { IconName } from "@/components/ui/Icon";
import type { AppointmentService } from "@/types";

// Document checklists of the ward services.
// Shared by the Services page and the "Book an appointment" form.
export const SERVICE_GUIDES: Array<{
  id: string;
  /** The matching service of the appointment form */
  appointmentService: AppointmentService;
  title: string;
  description: string;
  icon: IconName;
  documents: Array<{ name: string; note?: string }>;
}> = [
  {
    id: "birth",
    appointmentService: "BIRTH_REGISTRATION",
    title: "Birth Registration",
    description: "Register a newborn child's birth and obtain a birth certificate.",
    icon: "users",
    documents: [
      { name: "Parents' citizenship certificates", note: "Copies of the father's and mother's citizenship certificates." },
      { name: "Informant's citizenship certificate", note: "Identification of the person reporting the birth." },
      { name: "Hospital birth report", note: "If the child was born at a hospital or health institution." },
      { name: "Vaccination card", note: "For a home birth, the first vaccination record may be required." },
      { name: "Online birth registration form", note: "Complete the official event registration form and bring the token details." },
      { name: "Migration certificate", note: "If applicable to your circumstances." },
    ],
  },
  {
    id: "death",
    appointmentService: "DEATH_REGISTRATION",
    title: "Death Registration",
    description: "Register a death and obtain an official death registration certificate.",
    icon: "document",
    documents: [
      { name: "Deceased person's citizenship", note: "If citizenship was issued; otherwise, bring an available identity document." },
      { name: "Informant's citizenship certificate", note: "Citizenship of the person reporting the death." },
      { name: "Hospital death report", note: "If the death occurred at a health institution." },
      { name: "Online death registration form", note: "Complete the official event registration form." },
      { name: "Additional supporting documents", note: "The ward may request further evidence depending on the circumstances." },
    ],
  },
  {
    id: "land",
    appointmentService: "LAND_OWNERSHIP",
    title: "Land Ownership / Transfer",
    description: "Prepare for land ownership-related recommendations or transfer procedures.",
    icon: "building",
    documents: [
      { name: "Land ownership certificate (Lalpurja)", note: "Bring the original and copies if available." },
      { name: "Citizenship certificates", note: "Of the relevant landowners and applicants." },
      { name: "Latest property tax receipt", note: "Proof of applicable property tax payment." },
      { name: "Land parcel details", note: "Plot number, cadastral map or other available land records." },
      { name: "Application or written request", note: "Explain the specific land-related service you need." },
      { name: "Relationship or death certificate", note: "If the request concerns inheritance or transfer after a death." },
    ],
  },
  {
    id: "marriage",
    appointmentService: "MARRIAGE_REGISTRATION",
    title: "Marriage Registration",
    description: "Register a marriage and obtain an official marriage certificate.",
    icon: "users",
    documents: [
      { name: "Citizenship certificates", note: "Identification documents of both applicants." },
      { name: "Marriage registration application", note: "Complete the applicable registration form." },
      { name: "Photographs", note: "Bring passport-size photographs if requested." },
      { name: "Witness identification", note: "Citizenship documents of witnesses, where required." },
      { name: "Additional supporting documents", note: "The ward may request further documents depending on the circumstances." },
    ],
  },
  {
    id: "recommendation",
    appointmentService: "WARD_RECOMMENDATION",
    title: "Ward Recommendation",
    description: "Apply for a recommendation or verification letter from the ward.",
    icon: "clipboard",
    documents: [
      { name: "Citizenship certificate", note: "Of the applicant." },
      { name: "Written application", note: "Clearly mention the recommendation you need." },
      { name: "Supporting certificates", note: "Documents relevant to your specific request." },
      { name: "Photographs", note: "If required for the particular recommendation." },
    ],
  },
];
