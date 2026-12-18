// ЛР 13, вариант 11. Треугольник и его периметр.
#include <algorithm>
#include <array>
#include <cmath>
#include <iostream>

class Triangle {
public:
    // В базовом задании стороны открыты. Ввод проверяем через set.
    double a = 1, b = 1, c = 1;

    // Меняет три стороны одновременно, если треугольник существует.
    bool set(double a, double b, double c) {
        if (!std::isfinite(a) || !std::isfinite(b) || !std::isfinite(c))
            return false;
        std::array<double, 3> sides{a, b, c};
        std::sort(sides.begin(), sides.end());
        // Для x <= y <= z проверяем x > z - y без сложения больших сторон.
        if (sides[0] <= sides[2] - sides[1]) return false;
        this->a = a;
        this->b = b;
        this->c = c;
        return true;
    }

    // Возвращает сумму сторон в типе long double.
    long double perimeter() const {
        return static_cast<long double>(a) + b + c;
    }

    // Печатает стороны в порядке ввода.
    void print() const {
        std::cout << "Стороны: " << a << ", " << b << ", " << c << '\n';
    }
};

int main() {
    Triangle triangle;
    double a, b, c;
    std::cout << "Введите три стороны: ";
    if (!(std::cin >> a >> b >> c) || !triangle.set(a, b, c)) {
        std::cerr << "Некорректные стороны треугольника.\n";
        return 1;
    }
    triangle.print();
    std::cout << "Периметр: " << triangle.perimeter() << '\n';
}
