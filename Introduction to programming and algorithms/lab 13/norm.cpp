// ЛР 13, вариант 11. Длина, скалярное и векторное произведения.
#include <cmath>
#include <iostream>
#include <limits>
#include <stdexcept>

class Vector3D {
private:
    double x = 0, y = 0, z = 0;

    // Проверяет, помещается ли вычисленная координата в поле типа double.
    static double component(long double value) {
        if (!std::isfinite(value) ||
            std::abs(value) > std::numeric_limits<double>::max())
            throw std::overflow_error("Координата результата слишком велика.");
        return static_cast<double>(value);
    }

public:
    // Устанавливает координаты после проверки всей тройки.
    bool set(double x, double y, double z) {
        if (!std::isfinite(x) || !std::isfinite(y) || !std::isfinite(z))
            return false;
        this->x = x;
        this->y = y;
        this->z = z;
        return true;
    }

    // Геттеры возвращают отдельные координаты, сохраняя поля закрытыми.
    double getX() const { return x; }
    double getY() const { return y; }
    double getZ() const { return z; }

    // Выводит координаты в обычном порядке x, y, z.
    void print() const {
        std::cout << '(' << getX() << ", " << getY() << ", " << getZ() << ')';
    }

    // Евклидова норма. hypot учитывает масштаб координат.
    long double length() const {
        const auto value = std::hypot(static_cast<long double>(x), y, z);
        if (!std::isfinite(value))
            throw std::overflow_error("Переполнение длины вектора.");
        return value;
    }

    // Суммирует произведения соответствующих координат двух векторов.
    long double dot(const Vector3D& b) const {
        const long double ax = x, ay = y, az = z;
        const long double value = ax * b.x + ay * b.y + az * b.z;
        if (!std::isfinite(value))
            throw std::overflow_error("Переполнение скалярного произведения.");
        return value;
    }

    // Возвращает новый вектор; порядок сомножителей задаёт направление.
    Vector3D cross(const Vector3D& b) const {
        const long double ax = x, ay = y, az = z;
        Vector3D result;
        result.set(component(ay * b.z - az * b.y),
                   component(az * b.x - ax * b.z),
                   component(ax * b.y - ay * b.x));
        return result;
    }
};

// Читает три координаты объекта через его открытый интерфейс.
bool readVector(Vector3D& value) {
    double x, y, z;
    return (std::cin >> x >> y >> z) && value.set(x, y, z);
}

int main() {
    // Элементы массива хранят два независимых вектора.
    Vector3D vectors[2];
    Vector3D& a = vectors[0];
    Vector3D& b = vectors[1];
    std::cout << "Введите координаты A и B (две тройки): ";
    if (!readVector(a) || !readVector(b)) {
        std::cerr << "Ошибка ввода координат.\n";
        return 1;
    }
    try {
        const Vector3D product = a.cross(b);
        const auto lenA = a.length(), lenB = b.length();
        const auto scalar = a.dot(b);
        std::cout << "A = "; a.print();
        std::cout << ", B = "; b.print();
        std::cout << "\n|A| = " << lenA << ", |B| = " << lenB
                  << "\nA * B = " << scalar << "\nA x B = ";
        product.print();
        std::cout << '\n';
    } catch (const std::overflow_error& e) {
        std::cerr << e.what() << '\n';
        return 1;
    }
}
