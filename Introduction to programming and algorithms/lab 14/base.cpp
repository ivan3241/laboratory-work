// ЛР 14, вариант 11. Жизненный цикл треугольника.
#include <algorithm>
#include <array>
#include <cmath>
#include <iostream>
#include <stdexcept>

class Triangle {
private:
    double a, b, c;

public:
    // Объект без аргументов — равносторонний треугольник.
    Triangle() : a(1), b(1), c(1) {
        std::cout << "Triangle()\n";
    }

    // Конструктор принимает только стороны существующего треугольника.
    Triangle(double x, double y, double z) : a(x), b(y), c(z) {
        if (!set(x, y, z))
            throw std::invalid_argument("Недопустимые стороны.");
        std::cout << "Triangle(a, b, c)\n";
    }

    // В протоколе стороны позволяют отличить уничтожаемые объекты.
    ~Triangle() {
        std::cout << "~Triangle ";
        print();
        std::cout << '\n';
    }

    // Изменяем все три поля только после проверки.
    bool set(double x, double y, double z) {
        if (!std::isfinite(x) || !std::isfinite(y) || !std::isfinite(z))
            return false;
        std::array<double, 3> sides{x, y, z};
        std::sort(sides.begin(), sides.end());
        if (sides[0] <= sides[2] - sides[1]) return false;
        a = x;
        b = y;
        c = z;
        return true;
    }

    // Складываем стороны в типе long double и проверяем результат.
    long double perimeter() const {
        const long double p = static_cast<long double>(a) + b + c;
        if (!std::isfinite(p))
            throw std::overflow_error("Периметр слишком велик.");
        return p;
    }
    void print() const { std::cout << '(' << a << ", " << b << ", " << c << ')'; }
};

int main() {
    Triangle unit;
    std::cout << "Периметр единичного: " << unit.perimeter() << '\n';
    double a, b, c;
    std::cout << "Введите три стороны: ";
    if (!(std::cin >> a >> b >> c)) {
        std::cerr << "Ошибка ввода.\n";
        return 1;
    }
    try {
        Triangle triangle(a, b, c);
        const auto p = triangle.perimeter();
        std::cout << "Периметр: " << p << '\n';
    } catch (const std::exception& error) {
        std::cerr << error.what() << '\n';
        return 1;
    }
}
