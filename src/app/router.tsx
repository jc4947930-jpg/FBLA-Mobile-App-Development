import { Route, Routes } from "react-router-dom";
import { SettingsScreen } from "../features/settings";
import { HomeScreen } from "./HomeScreen";

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomeScreen />} />
      <Route path="/settings" element={<SettingsScreen />} />
    </Routes>
  );
}
