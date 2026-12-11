import { Route, Routes } from "react-router-dom";
import { HomeScreen } from "./HomeScreen";

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomeScreen />} />
    </Routes>
  );
}
