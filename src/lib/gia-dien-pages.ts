/** Public pages of the site: address, search title and the text served before the page's script runs. */
export type SitePage = {
  view: string;
  path: string;
  title: string;
  description: string;
  heading: string;
  text: string[];
};

export const SITE_NAME = "Khởi Doanh Gia Điển";

export const HOME: SitePage = {
  view: "home",
  path: "/",
  title: "Khởi Doanh Gia Điển — 啓盈家 · Gia môn cổ phong",
  description:
    "Gia điển của Khởi Doanh Gia theo phong cách cổ phong: gia môn chí, gia huấn, danh lục nhân gia, gia quy, lịch gia môn và văn thư.",
  heading: "Khởi Doanh Gia Điển · 啓盈家",
  text: [
    "Khởi Doanh Gia được dựng nên bởi Gia chủ Chu Tự Khanh, chính thức khai lập vào ngày 09 tháng 04 năm 2026.",
    "Khởi nghĩa là khai mở; Doanh hàm ý đầy đặn, tích tụ. Khởi là điểm bắt đầu, Doanh là thành quả của quá trình bồi đắp.",
    "Khởi Doanh Gia lấy gia môn làm gốc, lấy tình nghĩa làm nền. Mong người đồng hành thuận hòa, gia nghiệp bền lâu, cùng nhau vun đắp một mái nhà.",
    "Gia quy lập ra để giữ nếp nhà, chẳng phải để ràng buộc lòng người.",
  ],
};

export const ROLES: SitePage = {
  view: "roles",
  path: "/chuc-vi",
  title: "Chức vị & Gia sự — Khởi Doanh Gia Điển",
  description:
    "Chức vị trong Khởi Doanh Gia: Gia chủ, Quản gia, Ban Quản Trị, cùng quy định về bổ nhiệm, nghị sự, bàn giao và quản lý gia sản.",
  heading: "Gia môn chức vị",
  text: [
    "Gia chủ chủ quản gia môn, định hướng phát triển, bổ nhiệm chức vị và quyết định những sự vụ trọng yếu trong gia.",
    "Quản gia phụ trợ Gia chủ trong việc quản lý nhân gia, điều phối nội sự và duy trì nếp sinh hoạt chung.",
    "Chức vị được xác lập căn cứ vào năng lực, trách nhiệm và sự tín nhiệm của gia môn.",
  ],
};

export const ROSTER: SitePage = {
  view: "roster",
  path: "/danh-luc",
  title: "Danh lục nhân gia — Khởi Doanh Gia Điển",
  description:
    "Danh lục nhân gia Khởi Doanh Gia: trưởng bối, hậu bối, danh xưng và vai vế; tra cứu theo tên, mã nhân gia hoặc trạng thái.",
  heading: "Gia môn danh lục",
  text: ["Danh lục ghi danh xưng, vai vế và mã của nhân gia Khởi Doanh, chia theo Trưởng bối và Hậu bối."],
};

export const RULES: SitePage = {
  view: "rules",
  path: "/gia-quy",
  title: "Gia quy thất điều — Khởi Doanh Gia Điển",
  description:
    "Bảy điều gia quy của Khởi Doanh Gia: tôn ti hữu tự, đồng tâm thủ gia, hữu sự trình báo, nguyệt kỳ thanh lọc, nội sự cẩn mật và hơn nữa.",
  heading: "Gia quy thất điều",
  text: [
    "Bảy điều gia quy: Tôn ti hữu tự, Đồng tâm thủ gia, Hữu sự trình báo, Nguyệt kỳ thanh lọc, Nội sự cẩn mật, Công minh chấp quy, Khứ lưu tùy nguyện.",
    "Nhân gia mới cần đọc và xác nhận đã hiểu rõ trước khi chính thức nhập gia.",
  ],
};

export const EVENTS: SitePage = {
  view: "events",
  path: "/gia-mon-le",
  title: "Gia môn lệ & lịch gia môn — Khởi Doanh Gia Điển",
  description:
    "Lịch gia môn Khởi Doanh Gia: đồng khánh nguyệt kỳ mùng 09 hằng tháng, đại điển khai lập 09.04, đại sự ký và kỷ niệm chung.",
  heading: "Gia môn lệ",
  text: [
    "Ngày mùng 09 hằng tháng được định làm ngày kỷ niệm khai lập Khởi Doanh Gia.",
    "Ngày 09 tháng 04 hằng năm là ngày đại lễ kỷ niệm khai lập Khởi Doanh Gia.",
  ],
};

export const PETITIONS: SitePage = {
  view: "petitions",
  path: "/van-thu",
  title: "Gia môn văn thư — Khởi Doanh Gia Điển",
  description:
    "Gửi văn thư đến Khởi Doanh Gia: đơn xin nhập gia, tạm nghỉ, tái hoạt động, đổi danh xưng, rời gia môn hoặc trình báo, kiến nghị.",
  heading: "Gia môn văn thư",
  text: [
    "Các sự vụ liên quan đến việc nhập gia, tạm nghỉ, tái hoạt động và rời gia môn đều có thể trình báo thông qua hệ thống đơn từ chính thức của Khởi Doanh.",
  ],
};

export const SITE_PAGES = [HOME, ROLES, ROSTER, RULES, EVENTS, PETITIONS];
