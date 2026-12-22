import axios from "axios";
export const api = axios.create({ baseURL: "/api/" });
export function error(e) {
  const d = e.response?.data;
  return typeof d === "object"
    ? Object.entries(d)
        .map(([k, v]) => (isNaN(k) ? k + " · " : "") + v)
        .join(" — ")
    : "Không kết nối được máy chủ. Vui lòng thử lại.";
}
