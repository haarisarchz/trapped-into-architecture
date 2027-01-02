import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import EditCompanyClient from "@/components/company/EditCompanyClient";

export default function OwnerEditCompanyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F3F3F3]">
      <Navbar />
      <main className="flex-1">
        <EditCompanyClient mode="owner" />
      </main>
      <Footer />
    </div>
  );
}
