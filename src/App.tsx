import { lazy } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router";
import { Toaster } from "sonner";
import { AuthProvider } from "@/lib/auth";
import AppLayout from "@/components/AppLayout";
import { DialogProvider } from "@/components/dialogs";
import ProtectedRoute from "@/components/ProtectedRoute";
import LoginPage from "@/pages/LoginPage";

// Halaman dimuat saat dibuka, supaya layar pertama lebih cepat tampil di HP.
const HomePage = lazy(() => import("@/pages/HomePage"));
const SalesPage = lazy(() => import("@/pages/SalesPage"));
const NewSalePage = lazy(() => import("@/pages/NewSalePage"));
const SaleDetailPage = lazy(() => import("@/pages/SaleDetailPage"));
const ImportPage = lazy(() => import("@/pages/ImportPage"));
const ReportsPage = lazy(() => import("@/pages/ReportsPage"));
const ProductsPage = lazy(() => import("@/pages/ProductsPage"));
const CustomersPage = lazy(() => import("@/pages/CustomersPage"));
const UsersPage = lazy(() => import("@/pages/UsersPage"));

const queryClient = new QueryClient();

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <DialogProvider>
          <BrowserRouter basename={import.meta.env.BASE_URL}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route element={<ProtectedRoute />}>
                <Route element={<AppLayout />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/penjualan" element={<SalesPage />} />
                  <Route path="/penjualan/baru" element={<NewSalePage />} />
                  <Route path="/penjualan/:id" element={<SaleDetailPage />} />
                  <Route path="/impor" element={<ImportPage />} />
                  <Route path="/laporan" element={<ReportsPage />} />
                  <Route path="/produk" element={<ProductsPage />} />
                  <Route path="/pelanggan" element={<CustomersPage />} />
                  <Route path="/pengguna" element={<UsersPage />} />
                </Route>
              </Route>
            </Routes>
          </BrowserRouter>
        </DialogProvider>
      </AuthProvider>
      <Toaster richColors position="top-center" />
    </QueryClientProvider>
  );
}
