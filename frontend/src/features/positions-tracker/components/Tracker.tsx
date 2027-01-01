import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { NewOrderCard } from "@/components/dashboard/NewOrderCard";
import { BotActivityLogCard } from "@/components/dashboard/BotActivityLogCard";
import { OrdersPositionsCard } from "@/components/dashboard/OrdersPositionsCard";
import { EquityCurveCard } from "@/components/dashboard/EquityCurveCard";
import { TradeHistoryCard } from "@/components/dashboard/TradeHistoryCard";

export function Tracker() {
  return (
    <div className="flex-1 w-full h-full min-h-0 flex flex-col bg-background text-foreground select-none overflow-y-auto scrollbar-thin">
      {/* Constrained Max-Width Centered Container */}
      <div className="max-w-[1600px] mx-auto w-full flex flex-col p-3 sm:p-4 space-y-3 min-h-fit 2xl:min-h-full 2xl:h-full pb-10 2xl:pb-4">
        {/* 1. Top Fixed Header: Title + Mode Switch + Live & Available Balance + Status Banner */}
        <DashboardHeader />

        {/* 2. Main Dashboard Area: Responsive Terminal Layout */}
        <div className="flex-1 flex flex-col space-y-3 2xl:min-h-0">
          {/* Top Half: Left New Order & Right Stacked Bot Log + Open Positions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch 2xl:h-[55%] 2xl:min-h-[560px]">
            {/* Left: New Order Card (7 cols) */}
            <div className="lg:col-span-7 h-auto 2xl:h-full 2xl:min-h-0">
              <NewOrderCard />
            </div>

            {/* Right: Stacked Bot Activity Log & Orders/Positions (5 cols) */}
            <div className="lg:col-span-5 flex flex-col gap-3 2xl:grid 2xl:grid-rows-2 2xl:h-full 2xl:min-h-0">
              {/* Top Right: Monospace Bot Activity Log */}
              <div className="h-auto min-h-[260px] 2xl:h-full 2xl:min-h-[220px]">
                <BotActivityLogCard />
              </div>

              {/* Bottom Right: Flat Compact Orders & Open Positions Table */}
              <div className="h-auto min-h-[260px] 2xl:h-full 2xl:min-h-[220px]">
                <OrdersPositionsCard />
              </div>
            </div>
          </div>

          {/* Bottom Half: Left Equity Curve Area Chart & Right Trade History Stream */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch 2xl:h-[45%] 2xl:min-h-[340px]">
            {/* Left: Full-Width Win-Loss Equity Curve with top metrics header strip (7 cols) */}
            <div className="lg:col-span-7 h-auto min-h-[320px] 2xl:h-full 2xl:min-h-[280px]">
              <EquityCurveCard />
            </div>

            {/* Right: Trade History Stream with Quick Delete Actions (5 cols) */}
            <div className="lg:col-span-5 h-auto min-h-[320px] 2xl:h-full 2xl:min-h-[280px]">
              <TradeHistoryCard />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
