export interface Employee {
  id: number;
  Age: number;
  Attrition: "Yes" | "No";
  BusinessTravel: string;
  DailyRate: number;
  Department: string;
  DistanceFromHome: number;
  Education: number;
  EducationField: string;
  EnvironmentSatisfaction: number;
  Gender: string;
  HourlyRate: number;
  JobInvolvement: number;
  JobLevel: number;
  JobRole: string;
  JobSatisfaction: number;
  MaritalStatus: string;
  MonthlyIncome: number;
  MonthlyRate: number;
  NumCompaniesWorked: number;
  OverTime: string;
  PercentSalaryHike: number;
  PerformanceRating: number;
  RelationshipSatisfaction: number;
  StandardHours: number;
  StockOptionLevel: number;
  TotalWorkingYears: number;
  TrainingTimesLastYear: number;
  WorkLifeBalance: number;
  YearsAtCompany: number;
  YearsInCurrentRole: number;
  YearsSinceLastPromotion: number;
  YearsWithCurrManager: number;
  score: number | null;
  evaluation_note: number | null;
  comment: string | null;
}

/** Subset returned by the /sales, /rd and /hr endpoints */
export type DeptEmployee = Pick<
  Employee,
  | "id"
  | "Age"
  | "Attrition"
  | "Education"
  | "JobRole"
  | "MonthlyIncome"
  | "EnvironmentSatisfaction"
  | "JobInvolvement"
  | "RelationshipSatisfaction"
  | "PerformanceRating"
  | "JobSatisfaction"
  | "WorkLifeBalance"
>;

/** /stats — values come back as strings like "16.12%" and "2.73/4" */
export interface GlobalStats {
  total: number;
  attrition: string;
  satisfaction: string;
}

/** /<dept>/<dept>_stats */
export interface DeptStats {
  total_employees: number;
  attrition_rate: string;
  average_job_satisfaction: string;
}

export const parseNumber = (value: string | number | undefined | null): number =>
  // parseFloat stops at the first non-numeric char: "2.73/4" -> 2.73, "16.12%" -> 16.12
  typeof value === "number" ? value : parseFloat(String(value ?? "0")) || 0;
