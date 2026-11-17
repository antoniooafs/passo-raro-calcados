import { Route, Routes } from 'react-router-dom';
import { RequireAuth } from './components/guards';
import { AdminLayout, StoreLayout } from './components/layout';
import { ButtonLink, Icon } from './components/ui';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { VerificationPage } from './pages/auth/VerificationPage';
import { DashboardPage } from './pages/admin/DashboardPage';
import { OrdersAdminPage } from './pages/admin/OrdersAdminPage';
import { ProductFormPage } from './pages/admin/ProductFormPage';
import { ProductHistoryPage } from './pages/admin/ProductHistoryPage';
import { ProductsPage } from './pages/admin/ProductsPage';
import { UsersPage } from './pages/admin/UsersPage';
import { PaymentGatewayPage } from './pages/gateway/PaymentGatewayPage';
import { CartPage } from './pages/store/CartPage';
import { CatalogPage } from './pages/store/CatalogPage';
import { CheckoutPage } from './pages/store/CheckoutPage';
import { MyOrdersPage, OrderConfirmationPage } from './pages/store/OrderPages';
import { ProductDetailPage } from './pages/store/ProductDetailPage';

function NotFound() {
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <div className="mb-4 rounded-2xl bg-zinc-100 p-4 text-zinc-500">
        <Icon name="search" className="size-8" />
      </div>
      <p className="font-mono text-sm font-semibold text-zinc-500">404</p>
      <h1 className="heading mt-1 text-3xl">Página não encontrada</h1>
      <ButtonLink to="/" className="mt-6">
        Voltar ao catálogo
      </ButtonLink>
    </div>
  );
}

/** Rotas — ESPECIFICACAO.md §16. */
export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/cadastro" element={<RegisterPage />} />
      <Route
        path="/gateway/pagamento/:sessionId"
        element={
          <RequireAuth roles={['cliente']}>
            <PaymentGatewayPage />
          </RequireAuth>
        }
      />

      <Route element={<StoreLayout />}>
        <Route index element={<CatalogPage />} />
        <Route path="/produto/:id" element={<ProductDetailPage />} />
        <Route path="/verificacao" element={<RequireAuth><VerificationPage /></RequireAuth>} />
        <Route path="/carrinho" element={<RequireAuth roles={['cliente']}><CartPage /></RequireAuth>} />
        <Route path="/checkout" element={<RequireAuth roles={['cliente']}><CheckoutPage /></RequireAuth>} />
        <Route path="/pedido/:id" element={<RequireAuth><OrderConfirmationPage /></RequireAuth>} />
        <Route path="/meus-pedidos" element={<RequireAuth roles={['cliente']}><MyOrdersPage /></RequireAuth>} />
        <Route path="*" element={<NotFound />} />
      </Route>

      <Route
        path="/admin"
        element={
          <RequireAuth roles={['admin', 'funcionario']}>
            <AdminLayout />
          </RequireAuth>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="produtos" element={<ProductsPage />} />
        <Route path="produtos/novo" element={<RequireAuth roles={['admin']}><ProductFormPage /></RequireAuth>} />
        <Route path="produtos/:id/editar" element={<RequireAuth roles={['admin']}><ProductFormPage /></RequireAuth>} />
        <Route path="produtos/:id/historico" element={<ProductHistoryPage />} />
        <Route path="pedidos" element={<OrdersAdminPage />} />
        <Route path="usuarios" element={<RequireAuth roles={['admin']}><UsersPage /></RequireAuth>} />
      </Route>
    </Routes>
  );
}
