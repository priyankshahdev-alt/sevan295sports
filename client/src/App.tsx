import { Navigate, Route, Routes } from "react-router-dom";

import { AdminLayout } from "@/components/admin/admin-layout";
import { RequireAuth, RequireStaff } from "@/components/auth/require-auth";
import { SiteLayout } from "@/components/layout/site-layout";
import { AboutPage } from "@/pages/about";
import { BharatArmyPage } from "@/pages/about/bharat-army";
import { CareersPage } from "@/pages/about/careers";
import { ClientsPage } from "@/pages/about/clients";
import { LeadershipPage } from "@/pages/about/leadership";
import { SportEventsPage } from "@/pages/about/sport-events";
import { AdminLoginPage } from "@/pages/admin-login";
import { AdminAuditPage } from "@/pages/admin/audit";
import { AdminAutoSchedulingPage } from "@/pages/admin/auto-scheduling";
import { AdminCalendarPage } from "@/pages/admin/calendar";
import { AdminBlackoutsPage } from "@/pages/admin/blackouts";
import { AdminDashboardPage } from "@/pages/admin/dashboard";
import { AdminFeesPage } from "@/pages/admin/fees";
import { AdminImagesPage } from "@/pages/admin/images";
import { AdminInquiriesPage } from "@/pages/admin/inquiries";
import { AdminMatchesPage } from "@/pages/admin/matches";
import { AdminNewsPage } from "@/pages/admin/news";
import { AdminPlayersPage } from "@/pages/admin/players";
import { AdminRegistrationsPage } from "@/pages/admin/registrations";
import { AdminSettingsPage } from "@/pages/admin/settings";
import { AdminTeamsPage } from "@/pages/admin/teams";
import { AdminTournamentsPage } from "@/pages/admin/tournaments";
import { AdminUsersPage } from "@/pages/admin/users";
import { BaplPage } from "@/pages/bapl";
import { BaplTournamentsPage } from "@/pages/bapl-tournaments";
import { BusinessVerticalDetailPage } from "@/pages/business-vertical-detail";
import { BusinessVerticalsPage } from "@/pages/business-verticals";
import { ContactPage } from "@/pages/contact";
import { DashboardPage } from "@/pages/dashboard";
import { DashboardBlackoutDatesPage } from "@/pages/dashboard-blackout-dates";
import { DashboardIdCardPage } from "@/pages/dashboard-id-card";
import { DashboardProfilePage } from "@/pages/dashboard-profile";
import { EventDetailPage } from "@/pages/event-detail";
import { ForgotPasswordPage } from "@/pages/forgot-password";
import { HomePage } from "@/pages/home";
import { ImagesPage } from "@/pages/images";
import { LeagueDetailPage } from "@/pages/league-detail";
import { PrivacyPolicyPage, TermsOfServicePage } from "@/pages/legal";
import { LoginPage } from "@/pages/login";
import { NewsPage } from "@/pages/news";
import { NewsDetailPage } from "@/pages/news-detail";
import { NotFoundPage } from "@/pages/not-found";
import { RegisterPage } from "@/pages/register";
import { ResetPasswordPage } from "@/pages/reset-password";
import { ServiceDetailPage } from "@/pages/services/service-detail";
import { CricketToursPage } from "@/pages/services/cricket-tours";
import { BusinessEventsPage } from "@/pages/services/business-events";
import { ServicesPage } from "@/pages/services";
import { TournamentDetailPage } from "@/pages/tournament-detail";
import { TournamentsPage } from "@/pages/tournaments";
import { VerifyIdPage } from "@/pages/verify-id";

export default function App() {
  return (
    <Routes>
      <Route path="admin/login" element={<AdminLoginPage />} />

      <Route
        path="admin"
        element={
          <RequireStaff>
            <AdminLayout />
          </RequireStaff>
        }
      >
        <Route index element={<AdminDashboardPage />} />
        <Route path="tournaments" element={<AdminTournamentsPage />} />
        <Route path="players" element={<AdminPlayersPage />} />
        <Route path="teams" element={<AdminTeamsPage />} />
        <Route path="auto-scheduling" element={<AdminAutoSchedulingPage />} />
        <Route path="calendar" element={<AdminCalendarPage />} />
        <Route path="matches" element={<AdminMatchesPage />} />
        <Route path="blackouts" element={<AdminBlackoutsPage />} />
        <Route path="registrations" element={<AdminRegistrationsPage />} />
        <Route path="fees" element={<AdminFeesPage />} />
        <Route path="images" element={<AdminImagesPage />} />
        <Route path="news" element={<AdminNewsPage />} />
        <Route path="inquiries" element={<AdminInquiriesPage />} />
        <Route path="users" element={<AdminUsersPage />} />
        <Route path="settings" element={<AdminSettingsPage />} />
        <Route path="audit" element={<AdminAuditPage />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>

      <Route element={<SiteLayout />}>
        <Route index element={<HomePage />} />

        <Route path="tournaments" element={<TournamentsPage />} />
        <Route path="tournaments/:slug" element={<TournamentDetailPage />} />

        <Route path="about" element={<AboutPage />} />
        <Route path="about/sport-events" element={<SportEventsPage />} />
        <Route path="about/leadership" element={<LeadershipPage />} />
        <Route path="about/clients" element={<ClientsPage />} />
        <Route path="about/bharat-army" element={<BharatArmyPage />} />
        <Route path="about/careers" element={<CareersPage />} />

        <Route path="business-verticals" element={<BusinessVerticalsPage />} />
        <Route path="business-verticals/:slug" element={<BusinessVerticalDetailPage />} />

        <Route path="services" element={<ServicesPage />} />
        <Route path="services/cricket-tours" element={<CricketToursPage />} />
        <Route path="services/business-events" element={<BusinessEventsPage />} />
        <Route path="services/:slug" element={<ServiceDetailPage />} />

        <Route path="bapl" element={<BaplPage />} />
        <Route path="bapl/leagues/:slug" element={<LeagueDetailPage />} />
        <Route path="bapl/tournaments" element={<BaplTournamentsPage />} />

        <Route path="news" element={<NewsPage />} />
        <Route path="news/:slug" element={<NewsDetailPage />} />
        <Route path="images" element={<ImagesPage />} />
        <Route path="events/:slug" element={<EventDetailPage />} />
        <Route path="contact" element={<ContactPage />} />
        <Route path="privacy-policy" element={<PrivacyPolicyPage />} />
        <Route path="terms-of-service" element={<TermsOfServicePage />} />
        <Route path="verify/:userId" element={<VerifyIdPage />} />

        <Route path="login" element={<LoginPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route
          path="dashboard"
          element={
            <RequireAuth>
              <DashboardPage />
            </RequireAuth>
          }
        />
        <Route
          path="dashboard/profile"
          element={
            <RequireAuth>
              <DashboardProfilePage />
            </RequireAuth>
          }
        />
        <Route
          path="dashboard/id-card"
          element={
            <RequireAuth>
              <DashboardIdCardPage />
            </RequireAuth>
          }
        />
        <Route
          path="dashboard/blackout-dates"
          element={
            <RequireAuth>
              <DashboardBlackoutDatesPage />
            </RequireAuth>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
