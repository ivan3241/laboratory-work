// ЛР 13, вариант 11. Даты пролептического григорианского календаря.
#include <array>
#include <iomanip>
#include <iostream>
#include <stdexcept>
#include <new>

class Date {
private:
    int day = 1, month = 1, year = 1;

    // Вековой год високосный, только если он кратен 400.
    static bool isLeap(int y) {
        return y % 4 == 0 && (y % 100 != 0 || y % 400 == 0);
    }

    // Число дней в корректном месяце с учётом високосного февраля.
    static int monthLength(int m, int y) {
        constexpr std::array<int, 12> days{
            31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31};
        return days[m - 1] + (m == 2 && isLeap(y) ? 1 : 0);
    }

    // Число полных дней от 01.01.0001 до 1 января года y.
    static int daysBeforeYear(int y) {
        const int full = y - 1;
        return 365 * full + full / 4 - full / 100 + full / 400;
    }

    // Номер дня с нуля. Полные месяцы этого года добавляем по очереди.
    int ordinal() const {
        int n = daysBeforeYear(year) + day - 1;
        for (int m = 1; m < month; ++m) n += monthLength(m, year);
        return n;
    }

public:
    // Геттеры возвращают части даты без возможности изменить поля.
    int getDay() const { return day; }
    int getMonth() const { return month; }
    int getYear() const { return year; }

    // Сначала проверяет все поля, затем сохраняет новую дату.
    bool set(int day, int month, int year) {
        if (year < 1 || year > 9999 || month < 1 || month > 12 ||
            day < 1 || day > monthLength(month, year)) return false;
        this->day = day;
        this->month = month;
        this->year = year;
        return true;
    }

    // Возвращает новую дату после сдвига, сохраняя исходный объект.
    Date addDays(long long offset) const {
        const int first = ordinal();
        const int last = daysBeforeYear(10000) - 1;
        if (offset < -first || offset > last - first)
            throw std::out_of_range("Сдвиг выходит за диапазон 1..9999.");
        const int target = first + static_cast<int>(offset);

        // Ищем наибольший год, начало которого не позже target.
        int lo = 1, hi = 10000;
        while (hi - lo > 1) {
            const int mid = lo + (hi - lo) / 2;
            if (daysBeforeYear(mid) <= target) lo = mid;
            else hi = mid;
        }
        int rest = target - daysBeforeYear(lo);
        int m = 1;
        while (rest >= monthLength(m, lo)) {
            rest -= monthLength(m, lo);
            ++m;
        }
        Date result;
        result.set(rest + 1, m, lo);
        return result;
    }

    // Знаковая разность: this минус other, в полных календарных днях.
    int difference(const Date& other) const {
        return ordinal() - other.ordinal();
    }

    // 01.01.0001 соответствует понедельнику; неделя повторяется через 7 дней.
    const char* weekday() const {
        static constexpr const char* names[]{"понедельник", "вторник",
            "среда", "четверг", "пятница", "суббота", "воскресенье"};
        return names[ordinal() % 7];
    }

    // Печатает дату как ДД.ММ.ГГГГ, затем восстанавливает заполнитель.
    void print() const {
        const char old = std::cout.fill('0');
        std::cout << std::setw(2) << getDay() << '.' << std::setw(2) << getMonth()
                  << '.' << std::setw(4) << getYear();
        std::cout.fill(old);
    }
};

// Читает и проверяет дату через set, не обращаясь к закрытым полям.
bool readDate(Date& value) {
    int day, month, year;
    return (std::cin >> day >> month >> year) && value.set(day, month, year);
}

// Владелец двух дат: память освобождается и при раннем выходе.
class DatePair {
private:
    Date* dates;

public:
    // Создаёт два объекта Date в одном динамическом массиве.
    DatePair() : dates(new Date[2]) {}

    // Уничтожает оба объекта и освобождает блок ровно один раз.
    ~DatePair() { delete[] dates; }

    // Запрещаем двум владельцам освобождать один и тот же массив.
    DatePair(const DatePair&) = delete;
    DatePair& operator=(const DatePair&) = delete;

    // Возвращают ссылки на даты A и B без копирования.
    Date& first() { return dates[0]; }
    Date& second() { return dates[1]; }
};

// Читает даты, выводит разность и сдвиг. Код 1 означает ошибку.
int calculate(DatePair& pair) {
    Date& a = pair.first();
    Date* b = &pair.second();  // Указатель не владеет памятью.
    long long offset;
    std::cout << "Введите дату A (день месяц год): ";
    if (!readDate(a)) {
        std::cerr << "Некорректная дата A.\n";
        return 1;
    }
    std::cout << "Введите дату B (день месяц год): ";
    if (!readDate(*b)) {
        std::cerr << "Некорректная дата B.\n";
        return 1;
    }
    std::cout << "Сдвиг A в днях: ";
    if (!(std::cin >> offset)) {
        std::cerr << "Некорректный сдвиг.\n";
        return 1;
    }
    std::cout << "День недели A: " << a.weekday()
              << "\nРазность B - A: " << b->difference(a) << '\n';
    try {
        const Date shifted = a.addDays(offset);
        std::cout << "После сдвига: ";
        shifted.print();
        std::cout << " (" << shifted.weekday() << ")\n";
    } catch (const std::out_of_range& e) {
        std::cerr << e.what() << '\n';
        return 1;
    }
    return 0;
}

int main() {
    try {
        DatePair pair;
        return calculate(pair);
    } catch (const std::bad_alloc&) {
        std::cerr << "Недостаточно памяти.\n";
        return 1;
    }
}
