import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router";
import { Toaster } from "sonner";
import { AuthProvider } from "@/lib/auth";
import AppLayout from "@/components/AppLayout";
import ProtectedRoute from "@/components/ProtectedRoute";
import CustomersPage from "@/pages/CustomersPage";
import HomePage from "@/pages/HomePage";
import ImportPage from "@/pages/ImportPage";
import LoginPage from "@/pages/LoginPage";
import NewSalePage from "@/pages/NewSalePage";
import ProductsPage from "@/pages/ProductsPage";
import ReportsPage from "@/pages/ReportsPage";
import SalesPage from "@/pages/SalesPage";
import UsersPage from "@/pages/UsersPage";

const queryClient = new QueryClient();

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/penjualan" element={<SalesPage />} />
                <Route path="/penjualan/baru" element={<NewSalePage />} />
                <Route path="/impor" element={<ImportPage />} />
                <Route path="/laporan" element={<ReportsPage />} />
                <Route path="/produk" element={<ProductsPage />} />
                <Route path="/pelanggan" element={<CustomersPage />} />
                <Route path="/pengguna" element={<UsersPage />} />
              </Route>
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
      <Toaster richColors position="top-center" />
    </QueryClientProvider>
  );
}
