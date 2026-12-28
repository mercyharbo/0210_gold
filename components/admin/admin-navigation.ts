import {
  Boxes,
  History,
  FolderTree,
  Images,
  LayoutDashboard,
  Library,
  MessageSquare,
  Package,
  Coins,
  ReceiptText,
  Undo2,
  ScrollText,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Users,
} from 'lucide-react'

export const navItems = [
  {
    title: 'Dashboard',
    href: '/admin',
    icon: LayoutDashboard,
  },
  {
    title: 'Products',
    href: '/admin/products',
    icon: Package,
  },
  {
    title: 'Inventory',
    href: '/admin/inventory',
    icon: Boxes,
  },
  {
    title: 'Inventory history',
    href: '/admin/inventory/history',
    icon: History,
  },
  {
    title: 'External sales',
    href: '/admin/inventory/sales',
    icon: ScrollText,
  },
  {
    title: 'Record sale',
    href: '/admin/inventory/record-sale',
    icon: ReceiptText,
  },
  {
    title: 'Categories',
    href: '/admin/categories',
    icon: FolderTree,
  },
  {
    title: 'Product guides',
    href: '/admin/product-guides',
    icon: Library,
  },
  {
    title: 'Banners',
    href: '/admin/hero-banners',
    icon: Images,
  },
  {
    title: 'Orders',
    href: '/admin/orders',
    icon: ShoppingCart,
  },
  {
    title: 'Refunds',
    href: '/admin/refunds',
    icon: Undo2,
  },
  {
    title: 'Customers',
    href: '/admin/customers',
    icon: Users,
  },
  {
    title: 'Reviews',
    href: '/admin/reviews',
    icon: MessageSquare,
  },
  {
    title: 'User roles',
    href: '/admin/user-roles',
    icon: ShieldCheck,
  },
  {
    title: 'Gold pricing',
    href: '/admin/gold-pricing',
    icon: Coins,
  },
  {
    title: 'Settings',
    href: '/admin/settings',
    icon: Settings,
  },
]
