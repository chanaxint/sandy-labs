/**
 * The company's legal facts, as the legal pages, the footer and the structured data will
 * show them. EVERY value is null until the owner provides it: none may be guessed or filled
 * with a placeholder that looks real. While a fact a document needs is null, that document
 * stays unpublished ("being prepared", lib/site/legal.ts).
 *
 * What the owner must provide (Turkey: TTK, 6563, KVKK 6698, 6502 and the Distance
 * Contracts Regulation):
 *  - legalName       the registered trade name (ticaret unvanı)
 *  - address         the registered address (merkez adresi)
 *  - taxOffice       the tax office (vergi dairesi)
 *  - taxNumber       the tax number (vergi kimlik numarası)
 *  - mersis          the MERSIS number
 *  - tradeRegistry   the trade registry office and number (ticaret sicil)
 *  - kep             the registered e-mail (KEP) address
 *  - email           a contact e-mail for customers and data subjects
 *  - phone           a contact phone number
 *  - verbis          VERBIS registration: "registered" (with its number) or "exempt"
 *  - processors      the hosting provider and every processor that receives personal data
 *                    (e.g. the database, e-mail and AI providers once they are chosen), with
 *                    their country, for the KVKK transfer disclosures
 *
 * The documents themselves must be written or reviewed by a lawyer before they are published.
 */

export type Processor = {
  /** The provider's name, e.g. the hosting company. */
  name: string;
  /** What it does with personal data, e.g. "hosting", "e-mail delivery". */
  purpose: string;
  /** Where the data is processed (for cross-border transfer disclosures). */
  country: string;
};

export type CompanyFacts = {
  legalName: string | null;
  address: string | null;
  taxOffice: string | null;
  taxNumber: string | null;
  mersis: string | null;
  tradeRegistry: string | null;
  kep: string | null;
  email: string | null;
  phone: string | null;
  verbis: { status: "registered"; number: string } | { status: "exempt" } | null;
  /** null until the list is confirmed (an empty list would claim there are none). */
  processors: Processor[] | null;
};

export const company: CompanyFacts = {
  legalName: null,
  address: null,
  taxOffice: null,
  taxNumber: null,
  mersis: null,
  tradeRegistry: null,
  kep: null,
  email: null,
  phone: null,
  verbis: null,
  processors: null,
};

export type CompanyFact = keyof CompanyFacts;

/** The facts in `needed` that are still missing. */
export const missingFacts = (needed: readonly CompanyFact[]) => needed.filter((k) => company[k] === null);
