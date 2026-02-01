# Frontend Design (React + TypeScript + Vite)

**Last Updated:** 2026-02-01

## 1. Tổng quan

Frontend SMD là một Single Page Application (SPA) được phát triển bằng **React 18** và **TypeScript**, sử dụng **Vite** làm công cụ build. Giao diện được thiết kế theo phong cách "Academic Minimal Design", tập trung vào tính chuyên nghiệp và trải nghiệm người dùng tối ưu.

- **Dev server**: `http://localhost:3000`
- **Backend base URL**: `VITE_API_URL` (trong `frontend/.env`)
- **Main Style**: TailwindCSS kết hợp với hệ thống Component UI tùy chỉnh.

---

## 2. Danh sách trang và Phân quyền (20 Pages)

Hệ thống điều tuyến sử dụng `react-router-dom` v6 với các Route Guard để đảm bảo bảo mật.

### 2.1. Nhóm Công khai (Public)
| Route | Page | Truy cập |
|-------|------|----------|
| `/login` | LoginPage | Mọi người |
| `/register` | RegisterPage | Mọi người |
| `/public/search` | PublicSearchPage | Mọi người |
| `/public/syllabi/:id` | PublicSyllabusPage | Mọi người |

### 2.2. Nhóm Nội bộ (Authenticated)
| Route | Page | Roles được phép |
|-------|------|-----------------|
| `/app/dashboard` | DashboardPage | Mọi authenticated user |
| `/app/syllabi` | SyllabusListPage | Mọi authenticated user |
| `/app/syllabi/new` | SyllabusCreatePage | LECTURER |
| `/app/syllabi/:id` | SyllabusDetailPage | Mọi authenticated user |
| `/app/syllabi/:id/edit` | SyllabusEditPage | LECTURER (Owner) |
| `/app/syllabi/:id/compare` | SyllabusComparePage | Mọi authenticated user |
| `/app/notifications` | NotificationCenterPage | Mọi authenticated user |

### 2.3. Nhóm Quản trị & Phê duyệt (Role-specific)
| Route | Page | Role bắt buộc |
|-------|------|---------------|
| `/app/admin/users` | UserManagementPage | ADMIN |
| `/app/admin/system-settings` | SystemSettingsPage | ADMIN |
| `/app/admin/publishing` | PublishingManagementPage | ADMIN |
| `/app/hod/reviews` | HodReviewQueuePage | HOD |
| `/app/hod/reviews/:id` | HodReviewDetailPage | HOD |
| `/app/aa/reviews` | AaReviewQueuePage | AA |
| `/app/aa/reviews/:id` | AaReviewDetailPage | AA |
| `/app/principal/reviews` | PrincipalReviewQueuePage | PRINCIPAL |
| `/app/principal/reviews/:id` | PrincipalReviewDetailPage | PRINCIPAL |

---

## 3. Quản lý Trạng thái (State Management)

- **AuthContext**: Quản lý thông tin user hiện tại, token và logic đăng nhập/đăng xuất.
- **NotificationContext**: Quản lý danh sách thông báo in-app và trạng thái chưa đọc.
- **Custom Hooks**: Sử dụng `useSyllabus`, `useFiles` để tách biệt logic gọi API và UI.

---

## 4. Xử lý File đính kèm

- **Thành phần UI**: `VersionAttachments` component.
- **Tính năng**:
  - Hỗ trợ kéo thả (Drag & Drop) và chọn file từ máy tính.
  - Hiển thị danh sách file kèm metadata (size, type, date).
  - Tự động ẩn các nút Mutate (Delete, Replace) nếu Syllabus không ở trạng thái **DRAFT**.
  - Tự động xử lý Signed URL để hiển thị/tải file an toàn.

---

## 5. Floating AI Assistant (Dual Mode)

- Chatbot hỗ trợ người dùng 24/7, gắn cố định ở góc dưới bên phải màn hình.
- **Mode 1: Chat Assistant**: Giải đáp thắc mắc về nội dung đề cương và quy trình hệ thống.
- **Mode 2: Version Compare**: Công cụ so sánh trực quan giữa các phiên bản đề cương (Cross-Syllabus support).
- **Tính năng đặc biệt**: Tích hợp hiển thị Diff report trực tiếp trong khung chat với định dạng markdown dễ đọc.

---

## 6. Feedback & Audit Trail

- **Workflow Timeline**: Hiển thị quá trình luân chuyển đề cương qua các trạng thái.
- **Rejection Visibility**: Lecturer có thể xem trực tiếp lý do từ chối (Comment của HOD/AA) ngay trên trang chi tiết để chỉnh sửa kịp thời.
- **Student Insights**: Tích hợp hiển thị feedback từ sinh viên cho các bản đề cương đã xuất bản.

---

**Cấu trúc Frontend đảm bảo tính modular, dễ bảo trì và mở rộng.**

