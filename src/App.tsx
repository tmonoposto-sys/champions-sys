import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
// Login
import LoginPage from "./pages/LoginPage";

// Admin
import AdminLayout from "./pages/admin/AdminLayout";
import AdminDashboard from "./pages/admin/AdminDashboard";
import TeamsPage from "./pages/admin/TeamsPage";
import DriversPage from "./pages/admin/DriversPage";
import RacesPage from "./pages/admin/RacesPage";
import ResultsPage from "./pages/admin/ResultsPage";
import SettingsPage from "./pages/admin/SettingsPage";

// Public
import PublicLayout from "./pages/public/PublicLayout";
import PublicHome from "./pages/public/PublicHome";
import PublicDrivers from "./pages/public/PublicDrivers";
import PublicDriverProfile from "./pages/public/PublicDriverProfile";
import PublicChampions from "./pages/public/PublicChampions";
import RegistrationPage from "./pages/public/RegistrationPage";
import PublicSectors from "./pages/public/PublicSectors";
import SeasonsPage from "./pages/admin/SeasonsPage";
import PublicConstructors from "./pages/public/PublicConstructors";
import PublicCalendar from "./pages/public/PublicCalendar";
import PublicPremium from "./pages/public/PublicPremium.tsx";

import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<LoginPage />} />

          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="teams" element={<TeamsPage />} />
            <Route path="drivers" element={<DriversPage />} />
            <Route path="races" element={<RacesPage />} />
            <Route path="results" element={<ResultsPage />} />
            <Route path="seasons" element={<SeasonsPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>

          <Route path="/:code/inscripcion" element={<RegistrationPage />} />

          <Route path="/:code" element={<PublicLayout />}>
            <Route index element={<PublicHome />} />
            <Route path="drivers" element={<PublicDrivers />} />
            <Route path="drivers/:driverId" element={<PublicDriverProfile />} />
            <Route path="constructors" element={<PublicConstructors />} />
            <Route path="calendar" element={<PublicCalendar />} />
            <Route path="campeones" element={<PublicChampions />} />
            <Route path="sectores" element={<PublicSectors />} />
            <Route path="premium" element={<PublicPremium />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
