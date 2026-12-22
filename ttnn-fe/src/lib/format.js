export const money = (n) => Number(n).toLocaleString("vi-VN") + " ₫";
export const date = (d) => d?.split("-").reverse().join("/");
