export interface CategoricalExclusion {
  id: number;
  agency: string;
  agencyName: string;
  parent: string;
  parentName: string;
  category: string | null;
  code: string;
  text: string;
  fullText: string;
}

export interface AgencyGroup {
  code: string;
  name: string;
  subAgencies: { code: string; name: string; count: number }[];
  count: number;
}
