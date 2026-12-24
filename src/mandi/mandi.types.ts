
export interface MandiListParams {
  state?: string;
  district?: string;
  search?: string;
  data?: ApiMandi[];
  [key: string]: unknown;

}
interface ApiMandi {
  id: string;
  name: string;
  status?: string;
  state?: {
    name?: string | null;
  } | null;
  districts?: {
    name?: string | null;
  } | null;
}
