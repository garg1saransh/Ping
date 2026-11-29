import { apiFetch } from "../utils/api";

export const useFetchuser = async (userid: any) => {
  try {
    const res = await apiFetch("/api/auth/getotheruser", {
      method: "POST",
      body: JSON.stringify({ userid }),
    });
    const data = await res.json();
    if (data.Status === false) {
      return;
    }
    return data.user;
  } catch (error) {
    console.log(error);
  }
};
