import WidgetKit
import SwiftUI

struct Meal: Decodable {
    let title: String
    let body: String
}

struct Entry: TimelineEntry {
    let date: Date
    let meal: Meal
}

struct Meals: TimelineProvider {
    private let days: [String: Meal] = {
        guard let url = Bundle.main.url(forResource: "Meals", withExtension: "json"),
              let data = try? Data(contentsOf: url) else { return [:] }
        return (try? JSONDecoder().decode([String: Meal].self, from: data)) ?? [:]
    }()
    func entry(_ date: Date) -> Entry {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = .autoupdatingCurrent
        let key = String(format: "%02d-%02d", calendar.component(.month, from: date), calendar.component(.day, from: date))
        return Entry(date: date, meal: days[key] ?? Meal(title: "On this day", body: "Explore the presidential menu."))
    }
    func placeholder(in context: Context) -> Entry { entry(Date()) }
    func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) { completion(entry(Date())) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
        let calendar = Calendar.autoupdatingCurrent
        let start = calendar.startOfDay(for: Date())
        let entries = (0..<8).compactMap { calendar.date(byAdding: .day, value: $0, to: start) }.map(entry)
        completion(Timeline(entries: entries, policy: .atEnd))
    }
}

struct TodayView: View {
    let entry: Entry
    private var content: some View {
        VStack(alignment: .leading, spacing: 5) {
            Text("Obama Eats").font(.caption.bold()).foregroundStyle(.red)
            Text(entry.meal.title).font(.headline)
            Text(entry.meal.body).font(.subheadline)
        }.frame(maxWidth: .infinity, alignment: .leading)
    }
    var body: some View {
        if #available(iOS 17.0, *) {
            content.containerBackground(.background, for: .widget)
        } else {
            content.padding()
        }
    }
}

@main
struct TodayWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "ObamaEatsToday", provider: Meals()) { entry in
            TodayView(entry: entry)
        }.configurationDisplayName("On this day")
            .description("A meal from this day in the Obama presidency.")
            .supportedFamilies([.systemSmall, .systemMedium])
    }
}
