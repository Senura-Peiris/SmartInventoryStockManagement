
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
    ArrowRight,
    ArrowUpRight,
    BarChart3,
    Boxes,
    BrainCircuit,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    FileBarChart,
    Package,
    PackageCheck,
    ShieldCheck,
    ShoppingCart,
    Truck,
    Users,
    Bell,
    Activity,
    Warehouse,
    Smartphone,
    Laptop,
    Monitor,
    Headphones,
    Cpu,
    Tablet,
} from "lucide-react";

// HERO SLIDER
const slides = [
    {
        tag: "SMART ELECTRONIC INVENTORY MANAGEMENT",
        title: "Manage Your Electronic Devices.",
        highlight: "All in One Place.",
        description:
            "Organize smartphones, laptops, tablets, computer components and electronic accessories while keeping your stock information centralized and accessible.",
        image:
            "https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=1800&q=85",
    },
    {
        tag: "REAL-TIME STOCK MONITORING",
        title: "Stay Updated With",
        highlight: "Every Stock Movement.",
        description:
            "Monitor available electronic products, track incoming and outgoing stock, and identify low-stock and out-of-stock devices.",
        image:
            "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1800&q=85",
    },
    {
        tag: "SMART INVENTORY INSIGHTS",
        title: "Understand Your Stock.",
        highlight: "Make Better Decisions.",
        description:
            "Explore inventory reports, understand product performance and use intelligent insights to support your electronic stock management.",
        image:
            "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1800&q=85",
    },
];

// SYSTEM FEATURES
const features = [
    {
        icon: Package,
        title: "Electronic Product Management",
        description:
            "Organize smartphones, laptops, tablets, monitors, computer components and accessories with centralized product records.",
    },
    {
        icon: Boxes,
        title: "Stock Management",
        description:
            "Monitor available device quantities, record incoming and outgoing stock and manage inventory adjustments.",
    },
    {
        icon: Truck,
        title: "Supplier Management",
        description:
            "Maintain supplier information and organize relationships with electronic device distributors and suppliers.",
    },
    {
        icon: ShoppingCart,
        title: "Purchase Management",
        description:
            "Create purchase orders, monitor deliveries and record newly received electronic products.",
    },
    {
        icon: FileBarChart,
        title: "Reports & Analytics",
        description:
            "Review stock quantities, inventory value, product movements and inventory performance through reports.",
    },
    {
        icon: BrainCircuit,
        title: "AI Inventory Assistant",
        description:
            "Get assistance with inventory questions and intelligent insights to support stock management decisions.",
    },
    {
        icon: Users,
        title: "User & Role Management",
        description:
            "Manage business users and organize system access for administrators, inventory staff and managers.",
    },
    {
        icon: Bell,
        title: "Smart Notifications",
        description:
            "Stay informed about low-stock products, out-of-stock devices and important inventory updates.",
    },
];

// HIGHLIGHTS
const highlights = [
    {
        icon: Activity,
        title: "Centralized Inventory",
        description:
            "Access electronic product and stock information through one organized platform.",
    },
    {
        icon: ShieldCheck,
        title: "Role-Based Access",
        description:
            "Organize system access according to administrator, manager and inventory staff roles.",
    },
    {
        icon: BarChart3,
        title: "Inventory Insights",
        description:
            "Use inventory information and reports to understand your stock performance.",
    },
];

// PRODUCT CATEGORIES
const deviceCategories = [
    {
        icon: Smartphone,
        name: "Smartphones",
        description: "Mobile phones and smart devices",
    },
    {
        icon: Laptop,
        name: "Laptops",
        description: "Personal and business laptops",
    },
    {
        icon: Tablet,
        name: "Tablets",
        description: "Tablets and portable devices",
    },
    {
        icon: Monitor,
        name: "Monitors",
        description: "Computer monitors and displays",
    },
    {
        icon: Headphones,
        name: "Accessories",
        description: "Headphones, keyboards and more",
    },
    {
        icon: Cpu,
        name: "Components",
        description: "Processors and computer parts",
    },
];

export default function Index() {
    const navigate = useNavigate();

    const [activeSlide, setActiveSlide] = useState(0);

    // AUTOMATIC SLIDER
    useEffect(() => {
        const timer = setInterval(() => {
            setActiveSlide((current) => (current + 1) % slides.length);
        }, 5500);

        return () => clearInterval(timer);
    }, []);

    const nextSlide = () => {
        setActiveSlide((current) => (current + 1) % slides.length);
    };

    const previousSlide = () => {
        setActiveSlide(
            (current) => (current - 1 + slides.length) % slides.length
        );
    };

    // NAVIGATION
    const getStarted = () => {
        navigate("/admin/login");
    };

    const currentSlide = slides[activeSlide];

    return (
        <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">

            {/* NAVIGATION */}
            <header className="sticky top-0 z-50 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-xl">
                <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 lg:px-8">

                    <a href="/" className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
                            <Warehouse size={23} />
                        </div>

                        <div>
                            <h1 className="text-lg font-bold tracking-tight">
                                Smart<span className="text-blue-600">Inventory</span>
                            </h1>

                            <p className="text-[10px] font-medium tracking-[2px] text-[var(--muted)]">
                                ELECTRONIC STOCK MANAGEMENT
                            </p>
                        </div>
                    </a>

                    <button
                        onClick={getStarted}
                        className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
                    >
                        Get Started
                        <ArrowRight size={17} />
                    </button>

                </div>
            </header>

            {/* HERO SLIDER */}
            <section className="relative min-h-[570px] overflow-hidden bg-slate-950 lg:min-h-[650px]">

                {slides.map((slide, index) => (
                    <div
                        key={slide.title}
                        className={`absolute inset-0 transition-opacity duration-700 ${
                            activeSlide === index
                                ? "opacity-100"
                                : "pointer-events-none opacity-0"
                        }`}
                    >
                        <img
                            src={slide.image}
                            alt="Electronic devices and inventory management"
                            className="h-full w-full object-cover"
                        />

                        <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/85 to-slate-950/20" />
                    </div>
                ))}

                <div className="relative z-10 mx-auto flex min-h-[570px] max-w-7xl items-center px-5 py-20 lg:min-h-[650px] lg:px-8">

                    <div className="max-w-3xl">

                        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/10 px-4 py-2 text-xs font-semibold tracking-widest text-blue-300">
                            <span className="h-2 w-2 rounded-full bg-blue-400" />
                            {currentSlide.tag}
                        </div>

                        <h2 className="text-4xl font-bold leading-tight text-white sm:text-5xl lg:text-7xl">
                            {currentSlide.title}

                            <span className="mt-2 block text-blue-400">
                                {currentSlide.highlight}
                            </span>
                        </h2>

                        <p className="mt-7 max-w-xl text-base leading-8 text-slate-300 sm:text-lg">
                            {currentSlide.description}
                        </p>

                        <div className="mt-9 flex flex-wrap items-center gap-4">

                            <button
                                onClick={getStarted}
                                className="flex items-center gap-3 rounded-xl bg-blue-600 px-7 py-4 font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:-translate-y-1 hover:bg-blue-700"
                            >
                                Explore the System
                                <ArrowRight size={19} />
                            </button>

                            <button
                                onClick={() =>
                                    document.getElementById("features")?.scrollIntoView({
                                        behavior: "smooth",
                                    })
                                }
                                className="rounded-xl border border-white/30 px-7 py-4 font-semibold text-white transition hover:bg-white/10"
                            >
                                Discover Features
                            </button>

                        </div>

                        {/* SLIDER CONTROLS */}
                        <div className="mt-12 flex items-center gap-4">

                            <div className="flex gap-2">
                                {slides.map((slide, index) => (
                                    <button
                                        key={slide.title}
                                        onClick={() => setActiveSlide(index)}
                                        aria-label={`Go to slide ${index + 1}`}
                                        className={`h-2 rounded-full transition-all ${
                                            activeSlide === index
                                                ? "w-10 bg-blue-500"
                                                : "w-3 bg-white/40 hover:bg-white/70"
                                        }`}
                                    />
                                ))}
                            </div>

                            <div className="ml-2 flex gap-2">

                                <button
                                    onClick={previousSlide}
                                    aria-label="Previous slide"
                                    className="rounded-full border border-white/30 p-2 text-white transition hover:bg-white/15"
                                >
                                    <ChevronLeft size={19} />
                                </button>

                                <button
                                    onClick={nextSlide}
                                    aria-label="Next slide"
                                    className="rounded-full border border-white/30 p-2 text-white transition hover:bg-white/15"
                                >
                                    <ChevronRight size={19} />
                                </button>

                            </div>
                        </div>

                    </div>
                </div>
            </section>

            {/* INTRODUCTION */}
            <section className="mx-auto max-w-7xl px-5 py-20 lg:px-8">

                <div className="grid items-center gap-12 lg:grid-cols-2">

                    <div>

                        <p className="mb-3 text-sm font-bold uppercase tracking-[3px] text-blue-600">
                            A smarter way to manage electronic inventory
                        </p>

                        <h2 className="text-3xl font-bold leading-tight sm:text-4xl">
                            Everything Your Electronic Inventory Needs, In One Platform.
                        </h2>

                        <p className="mt-5 leading-8 text-[var(--muted)]">
                            Smart Inventory is designed for electronic device shops
                            and businesses. It brings product records, stock monitoring,
                            supplier management, purchasing, reporting and intelligent
                            inventory assistance together in one centralized system.
                        </p>

                        <div className="mt-7 space-y-4">

                            {[
                                "Centralized electronic product records",
                                "Organized stock movement management",
                                "Product quantities and inventory monitoring",
                                "Reports and inventory performance insights",
                                "Role-based access for different users",
                            ].map((item) => (
                                <div key={item} className="flex items-center gap-3">

                                    <CheckCircle2
                                        className="shrink-0 text-blue-600"
                                        size={20}
                                    />

                                    <span className="text-sm font-medium">
                                        {item}
                                    </span>

                                </div>
                            ))}

                        </div>
                    </div>

                    {/* INTRODUCTION IMAGE */}
                    <div className="relative">

                        <img
                            src="https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=1100&q=85"
                            alt="Laptop and electronic devices"
                            className="h-[390px] w-full rounded-3xl object-cover shadow-xl"
                        />

                        <div className="absolute -bottom-5 -left-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl sm:-left-6">

                            <div className="flex items-center gap-3">

                                <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
                                    <PackageCheck size={25} />
                                </div>

                                <div>
                                    <p className="text-sm font-bold">
                                        Electronic Inventory Control
                                    </p>

                                    <p className="text-xs text-[var(--muted)]">
                                        One centralized platform
                                    </p>
                                </div>

                            </div>
                        </div>

                    </div>

                </div>
            </section>

            {/* DEVICE CATEGORIES */}
            <section className="border-y border-[var(--border)] bg-[var(--surface)] py-20">

                <div className="mx-auto max-w-7xl px-5 lg:px-8">

                    <div className="mx-auto mb-12 max-w-2xl text-center">

                        <p className="mb-3 text-sm font-bold uppercase tracking-[3px] text-blue-600">
                            Designed for electronic products
                        </p>

                        <h2 className="text-3xl font-bold sm:text-4xl">
                            Manage Different Types of Devices
                        </h2>

                        <p className="mt-4 leading-7 text-[var(--muted)]">
                            Organize different electronic products and accessories
                            through a centralized inventory management platform.
                        </p>

                    </div>

                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">

                        {deviceCategories.map((item) => {
                            const Icon = item.icon;

                            return (
                                <article
                                    key={item.name}
                                    className="group flex items-center gap-5 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-6 transition duration-300 hover:-translate-y-1 hover:border-blue-400 hover:shadow-lg"
                                >

                                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-blue-600/10 text-blue-600 transition group-hover:bg-blue-600 group-hover:text-white">
                                        <Icon size={27} />
                                    </div>

                                    <div>
                                        <h3 className="text-base font-bold">
                                            {item.name}
                                        </h3>

                                        <p className="mt-1 text-sm text-[var(--muted)]">
                                            {item.description}
                                        </p>
                                    </div>

                                </article>
                            );
                        })}

                    </div>

                </div>
            </section>

            {/* FEATURES */}
            <section
                id="features"
                className="border-b border-[var(--border)] bg-[var(--bg)] py-20"
            >

                <div className="mx-auto max-w-7xl px-5 lg:px-8">

                    <div className="mx-auto mb-12 max-w-2xl text-center">

                        <p className="mb-3 text-sm font-bold uppercase tracking-[3px] text-blue-600">
                            Powerful system capabilities
                        </p>

                        <h2 className="text-3xl font-bold sm:text-4xl">
                            Explore Our Features
                        </h2>

                        <p className="mt-4 leading-7 text-[var(--muted)]">
                            The essential tools to organize electronic products,
                            control stock, coordinate purchasing and understand
                            inventory performance.
                        </p>

                    </div>

                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">

                        {features.map((feature) => {
                            const Icon = feature.icon;

                            return (
                                <article
                                    key={feature.title}
                                    className="group rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 transition duration-300 hover:-translate-y-2 hover:border-blue-400 hover:shadow-xl"
                                >

                                    <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600/10 text-blue-600 transition group-hover:bg-blue-600 group-hover:text-white">
                                        <Icon size={24} />
                                    </div>

                                    <h3 className="mb-3 text-lg font-bold">
                                        {feature.title}
                                    </h3>

                                    <p className="text-sm leading-7 text-[var(--muted)]">
                                        {feature.description}
                                    </p>

                                    <div className="mt-5 flex items-center gap-2 text-sm font-semibold text-blue-600">
                                        System feature
                                        <ArrowUpRight size={16} />
                                    </div>

                                </article>
                            );
                        })}

                    </div>
                </div>
            </section>

            {/* WHY CHOOSE US */}
            <section className="mx-auto max-w-7xl px-5 py-20 lg:px-8">

                <div className="mb-12 text-center">

                    <p className="mb-3 text-sm font-bold uppercase tracking-[3px] text-blue-600">
                        Built for better electronic inventory operations
                    </p>

                    <h2 className="text-3xl font-bold sm:text-4xl">
                        Manage Your Business With Confidence
                    </h2>

                </div>

                <div className="grid gap-8 md:grid-cols-3">

                    {highlights.map((item) => {
                        const Icon = item.icon;

                        return (
                            <div key={item.title} className="text-center">

                                <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600/10 text-blue-600">
                                    <Icon size={30} />
                                </div>

                                <h3 className="text-lg font-bold">
                                    {item.title}
                                </h3>

                                <p className="mx-auto mt-3 max-w-xs text-sm leading-7 text-[var(--muted)]">
                                    {item.description}
                                </p>

                            </div>
                        );
                    })}

                </div>
            </section>

            {/* CALL TO ACTION */}
            <section className="px-5 pb-20 lg:px-8">

                <div className="mx-auto max-w-7xl overflow-hidden rounded-3xl bg-gradient-to-r from-blue-700 to-indigo-800 px-7 py-16 text-center text-white sm:px-12">

                    <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15">
                        <Boxes size={30} />
                    </div>

                    <h2 className="text-3xl font-bold sm:text-4xl">
                        Ready to Simplify Your Electronic Inventory?
                    </h2>

                    <p className="mx-auto mt-4 max-w-xl leading-7 text-blue-100">
                        Bring your electronic products, stock records and
                        inventory operations together through one organized platform.
                    </p>

                    <button
                        onClick={getStarted}
                        className="mt-8 inline-flex items-center gap-3 rounded-xl bg-white px-7 py-4 font-bold text-blue-700 transition hover:-translate-y-1 hover:bg-blue-50"
                    >
                        Get Started Now
                        <ArrowRight size={19} />
                    </button>

                </div>
            </section>

            {/* FOOTER */}
            <footer className="border-t border-[var(--border)] bg-[var(--surface)]">

                <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-5 py-7 text-center sm:flex-row sm:text-left lg:px-8">

                    <div className="flex items-center gap-2">
                        <Warehouse size={21} className="text-blue-600" />

                        <span className="font-bold">
                            Smart Inventory
                        </span>
                    </div>

                    <p className="text-sm text-[var(--muted)]">
                        © {new Date().getFullYear()} Smart Inventory Management System.
                        All rights reserved.
                    </p>

                </div>

            </footer>

        </div>
    );
}
