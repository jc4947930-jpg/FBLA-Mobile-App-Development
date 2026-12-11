import { Route, Routes } from "react-router-dom";
import { BudgetScreen } from "../features/budget";
import { ChecklistScreen } from "../features/checklist";
import { FeedScreen } from "../features/feed";
import { PlanScreen } from "../features/itinerary";
import { RecapScreen } from "../features/recap";
import { SearchScreen } from "../features/search";
import { TodayScreen } from "../features/today";
import { SettingsScreen } from "../features/settings";
import { CreateTripScreen, JoinScreen, TripScreen } from "../features/trips";
import { VaultScreen } from "../features/vault";
import { HomeScreen } from "./HomeScreen";

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomeScreen />} />
      <Route path="/trips/new" element={<CreateTripScreen />} />
      <Route path="/trips/:tripId/plan" element={<PlanScreen />} />
      <Route path="/trips/:tripId/budget" element={<BudgetScreen />} />
      <Route path="/trips/:tripId/checklist" element={<ChecklistScreen />} />
      <Route path="/trips/:tripId/feed" element={<FeedScreen />} />
      <Route path="/trips/:tripId/vault" element={<VaultScreen />} />
      <Route path="/trips/:tripId/search" element={<SearchScreen />} />
      <Route path="/trips/:tripId/today" element={<TodayScreen />} />
      <Route path="/trips/:tripId/recap" element={<RecapScreen />} />
      <Route path="/trips/:tripId" element={<TripScreen />} />
      <Route path="/join" element={<JoinScreen />} />
      <Route path="/settings" element={<SettingsScreen />} />
    </Routes>
  );
}
